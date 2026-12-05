package com.example.claims.claims.domain;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Claim aggregate. All lifecycle rules live here: every intent method checks the status and the actor,
 * changes state and appends a history row. {@link #allowedActionsFor(Actor)} uses the same rule table
 * as the guards, so the UI's buttons can never disagree with what the server enforces.
 */
@Entity
@Table(name = "claim")
public class Claim {

    /** Statuses in which each action may be taken, by anyone with the right relationship to the claim. */
    private static final Map<ClaimAction, Set<ClaimStatus>> STATUSES_ALLOWING = new EnumMap<>(Map.of(
            ClaimAction.ASSIGN, EnumSet.of(ClaimStatus.SUBMITTED),
            ClaimAction.SET_RESERVE, EnumSet.of(ClaimStatus.UNDER_REVIEW, ClaimStatus.AWAITING_INFO, ClaimStatus.APPROVED),
            ClaimAction.REQUEST_INFO, EnumSet.of(ClaimStatus.UNDER_REVIEW),
            ClaimAction.RESPOND_INFO, EnumSet.of(ClaimStatus.AWAITING_INFO),
            ClaimAction.APPROVE, EnumSet.of(ClaimStatus.UNDER_REVIEW),
            ClaimAction.SETTLE, EnumSet.of(ClaimStatus.APPROVED),
            ClaimAction.REJECT, EnumSet.of(ClaimStatus.UNDER_REVIEW)));

    @Id
    private UUID id;
    private String reference;
    @Column(name = "policy_number")
    private String policyNumber;
    @Column(name = "claimant_id")
    private UUID claimantId;
    @Column(name = "market_code", length = 2)
    @JdbcTypeCode(SqlTypes.CHAR)
    private String marketCode;
    @Column(length = 3)
    @JdbcTypeCode(SqlTypes.CHAR)
    private String currency;
    @Enumerated(EnumType.STRING)
    private ClaimType type;
    @Column(name = "incident_date")
    private LocalDate incidentDate;
    @Column(name = "incident_location")
    private String incidentLocation;
    private String description;
    @Column(name = "claimed_amount")
    private BigDecimal claimedAmount;
    @Column(name = "reserve_amount")
    private BigDecimal reserveAmount;
    @Column(name = "settled_amount")
    private BigDecimal settledAmount;
    @Column(name = "rejection_reason")
    private String rejectionReason;
    @Enumerated(EnumType.STRING)
    private ClaimStatus status;
    @Column(name = "assigned_officer_id")
    private UUID assignedOfficerId;
    @Column(name = "team_id")
    private UUID teamId;
    @Column(name = "created_at")
    private Instant createdAt;
    @Column(name = "last_activity_at")
    private Instant lastActivityAt;
    @Version
    private Long version;

    @OneToMany(mappedBy = "claim", cascade = CascadeType.ALL)
    @OrderBy("at ASC")
    private List<ClaimHistory> history = new ArrayList<>();
    @OneToMany(mappedBy = "claim", cascade = CascadeType.ALL)
    @OrderBy("requestedAt ASC")
    private List<InfoRequest> infoRequests = new ArrayList<>();

    protected Claim() {
    }

    /** Creates a SUBMITTED claim after checking the policy rules (contract section 4). */
    public static Claim submit(Actor claimant, Policy policy, UUID teamId, String reference, ClaimType type,
                               LocalDate incidentDate, String incidentLocation, String description,
                               BigDecimal claimedAmount) {
        if (claimant.role() != Role.CLAIMANT) {
            throw new InvalidTransitionException("Only a claimant can submit a claim");
        }
        if (!policy.getHolderId().equals(claimant.id())) {
            throw new BusinessRuleException("Policy " + policy.getPolicyNumber() + " does not belong to you");
        }
        if (policy.getProductType() != type) {
            throw new BusinessRuleException("Policy " + policy.getPolicyNumber() + " covers " + policy.getProductType()
                    + " claims, not " + type);
        }
        if (!policy.isActive()) {
            throw new BusinessRuleException("Policy " + policy.getPolicyNumber() + " is not active ("
                    + policy.getValidFrom() + " to " + policy.getValidTo() + ")");
        }
        if (incidentDate.isAfter(LocalDate.now(ZoneOffset.UTC))) {
            throw new BusinessRuleException("Incident date cannot be in the future");
        }
        if (incidentDate.isBefore(policy.getValidFrom()) || incidentDate.isAfter(policy.getValidTo())) {
            throw new BusinessRuleException("Incident date is outside the policy's validity period");
        }
        BigDecimal amount = money(claimedAmount);
        if (amount.signum() <= 0) {
            throw new BusinessRuleException("Claimed amount must be greater than zero");
        }
        if (amount.compareTo(policy.getSumInsured()) > 0) {
            throw new BusinessRuleException("Claimed amount exceeds the sum insured of "
                    + policy.getSumInsured().toPlainString() + " " + policy.getCurrency());
        }
        Instant now = Instant.now();
        Claim c = new Claim();
        c.id = UUID.randomUUID();
        c.reference = reference;
        c.policyNumber = policy.getPolicyNumber();
        c.claimantId = claimant.id();
        c.marketCode = policy.getMarketCode();
        c.currency = policy.getCurrency();
        c.type = type;
        c.incidentDate = incidentDate;
        c.incidentLocation = incidentLocation;
        c.description = description;
        c.claimedAmount = amount;
        c.status = ClaimStatus.SUBMITTED;
        c.teamId = teamId;
        c.createdAt = now;
        c.lastActivityAt = now;
        c.history.add(new ClaimHistory(c, null, ClaimStatus.SUBMITTED, claimant.id(), null, now));
        return c;
    }

    // ---- intent methods ----

    /** Assigns the claim to {@code officer}. An officer may only assign themselves; a manager may pick anyone in the claim's team. */
    public void assign(Actor actor, Actor officer) {
        requireAllowed(ClaimAction.ASSIGN, actor);
        if (officer.role() != Role.OFFICER || !teamId.equals(officer.teamId())) {
            throw new BusinessRuleException("Claims can only be assigned to an officer of the claim's team");
        }
        if (actor.role() == Role.OFFICER && !actor.id().equals(officer.id())) {
            throw new BusinessRuleException("An officer can only assign a claim to themselves");
        }
        this.assignedOfficerId = officer.id();
        transition(ClaimStatus.UNDER_REVIEW, actor, null);
    }

    public void setReserve(Actor actor, BigDecimal amount) {
        requireAllowed(ClaimAction.SET_RESERVE, actor);
        BigDecimal reserve = positive(amount, "Reserve");
        this.reserveAmount = reserve;
        Instant now = touch();
        history.add(new ClaimHistory(this, status, status, actor.id(),
                "Reserve set to " + reserve.toPlainString() + " " + currency, now));
    }

    public void requestInfo(Actor actor, String question) {
        requireAllowed(ClaimAction.REQUEST_INFO, actor);
        Instant now = Instant.now();
        infoRequests.add(new InfoRequest(this, actor.id(), question, now));
        transition(ClaimStatus.AWAITING_INFO, actor, "Information requested");
    }

    public void respondToInfo(Actor actor, UUID requestId, String response) {
        requireAllowed(ClaimAction.RESPOND_INFO, actor);
        InfoRequest request = infoRequests.stream()
                .filter(r -> r.getId().equals(requestId))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Info request " + requestId + " not found"));
        if (!request.isOpen()) {
            throw new InvalidTransitionException("This information request has already been answered");
        }
        request.answer(response, Instant.now());
        transition(ClaimStatus.UNDER_REVIEW, actor, "Information provided");
    }

    public void approve(Actor actor) {
        requireAllowed(ClaimAction.APPROVE, actor);
        if (reserveAmount == null) {
            throw new BusinessRuleException("A reserve must be set before the claim can be approved");
        }
        transition(ClaimStatus.APPROVED, actor, null);
    }

    public void settle(Actor actor, BigDecimal amount) {
        requireAllowed(ClaimAction.SETTLE, actor);
        this.settledAmount = positive(amount, "Settled amount");
        transition(ClaimStatus.SETTLED, actor, null);
    }

    public void reject(Actor actor, String reason) {
        requireAllowed(ClaimAction.REJECT, actor);
        if (reason == null || reason.isBlank()) {
            throw new BusinessRuleException("A rejection reason is required");
        }
        this.rejectionReason = reason;
        transition(ClaimStatus.REJECTED, actor, reason);
    }

    // ---- authorisation: the single source of truth ----

    /** The actions {@code actor} may take now. APPROVE is only listed once a reserve exists. */
    public List<ClaimAction> allowedActionsFor(Actor actor) {
        List<ClaimAction> result = new ArrayList<>();
        for (ClaimAction action : ClaimAction.values()) {
            if (permitted(action, actor) && !(action == ClaimAction.APPROVE && reserveAmount == null)) {
                result.add(action);
            }
        }
        return result;
    }

    /** True if the claimant, the officer's team or the manager role gives this actor visibility. */
    public boolean isVisibleTo(Actor actor) {
        return switch (actor.role()) {
            case CLAIMANT -> claimantId.equals(actor.id());
            case OFFICER -> teamId.equals(actor.teamId());
            case MANAGER -> true;
        };
    }

    public void requireVersion(long expected) {
        if (version == null || version != expected) {
            throw new StaleVersionException(expected, version == null ? -1 : version);
        }
    }

    private boolean permitted(ClaimAction action, Actor actor) {
        if (!STATUSES_ALLOWING.get(action).contains(status)) {
            return false;
        }
        boolean assignedOfficer = actor.role() == Role.OFFICER && actor.id().equals(assignedOfficerId);
        return switch (action) {
            case ASSIGN -> actor.role() == Role.MANAGER
                    || (actor.role() == Role.OFFICER && teamId.equals(actor.teamId()));
            case RESPOND_INFO -> actor.role() == Role.CLAIMANT && claimantId.equals(actor.id());
            case SET_RESERVE, REQUEST_INFO, APPROVE, SETTLE, REJECT -> assignedOfficer;
        };
    }

    private void requireAllowed(ClaimAction action, Actor actor) {
        if (permitted(action, actor)) {
            return;
        }
        if (!STATUSES_ALLOWING.get(action).contains(status)) {
            throw new InvalidTransitionException("Action " + action + " is not allowed while the claim is " + status);
        }
        throw new InvalidTransitionException("You are not allowed to " + action + " this claim"
                + (actor.role() == Role.OFFICER ? " (only the assigned officer can)" : ""));
    }

    private void transition(ClaimStatus to, Actor actor, String reason) {
        ClaimStatus from = this.status;
        this.status = to;
        Instant now = touch();
        history.add(new ClaimHistory(this, from, to, actor.id(), reason, now));
    }

    private Instant touch() {
        this.lastActivityAt = Instant.now();
        return lastActivityAt;
    }

    private static BigDecimal positive(BigDecimal amount, String label) {
        if (amount == null || amount.signum() <= 0) {
            throw new BusinessRuleException(label + " must be greater than zero");
        }
        return money(amount);
    }

    private static BigDecimal money(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP);
    }

    public UUID getId() { return id; }
    public String getReference() { return reference; }
    public String getPolicyNumber() { return policyNumber; }
    public UUID getClaimantId() { return claimantId; }
    public String getMarketCode() { return marketCode; }
    public String getCurrency() { return currency; }
    public ClaimType getType() { return type; }
    public LocalDate getIncidentDate() { return incidentDate; }
    public String getIncidentLocation() { return incidentLocation; }
    public String getDescription() { return description; }
    public BigDecimal getClaimedAmount() { return claimedAmount; }
    public BigDecimal getReserveAmount() { return reserveAmount; }
    public BigDecimal getSettledAmount() { return settledAmount; }
    public String getRejectionReason() { return rejectionReason; }
    public ClaimStatus getStatus() { return status; }
    public UUID getAssignedOfficerId() { return assignedOfficerId; }
    public UUID getTeamId() { return teamId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getLastActivityAt() { return lastActivityAt; }
    public Long getVersion() { return version; }
    public List<ClaimHistory> getHistory() { return List.copyOf(history); }
    public List<InfoRequest> getInfoRequests() { return List.copyOf(infoRequests); }
}
