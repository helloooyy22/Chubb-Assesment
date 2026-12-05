package com.example.claims.claims.service;

import com.example.claims.claims.domain.Actor;
import com.example.claims.claims.domain.AppUser;
import com.example.claims.claims.domain.BusinessRuleException;
import com.example.claims.claims.domain.Claim;
import com.example.claims.claims.domain.ClaimStatus;
import com.example.claims.claims.domain.NotFoundException;
import com.example.claims.claims.domain.Policy;
import com.example.claims.claims.repository.ClaimRepository;
import com.example.claims.claims.repository.PolicyRepository;
import com.example.claims.claims.repository.TeamRepository;
import com.example.claims.claims.repository.UserRepository;
import com.example.claims.claims.web.dto.ClaimDetailResponse;
import com.example.claims.claims.web.dto.ClaimSummaryResponse;
import com.example.claims.claims.web.dto.CreateClaimRequest;
import com.example.claims.claims.web.dto.Money;
import com.example.claims.claims.web.dto.PageResponse;
import com.example.claims.claims.web.dto.PolicyResponse;
import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.function.Consumer;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Orchestrates use cases. Business rules stay in {@link Claim}; this class loads, scopes, checks the
 * version, delegates and maps. Check order: visible (404) -> stale version (409) -> action allowed (409) -> rules (422).
 */
@Service
@Transactional
public class ClaimService {

    public static final int MAX_PAGE_SIZE = 100;

    private final ClaimRepository claims;
    private final PolicyRepository policies;
    private final TeamRepository teams;
    private final UserRepository users;
    private final ClaimMapper mapper;

    ClaimService(ClaimRepository claims, PolicyRepository policies, TeamRepository teams, UserRepository users,
                 ClaimMapper mapper) {
        this.claims = claims;
        this.policies = policies;
        this.teams = teams;
        this.users = users;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public List<PolicyResponse> policiesOf(Actor actor) {
        return policies.findByHolderIdOrderByPolicyNumber(actor.id()).stream().map(PolicyResponse::from).toList();
    }

    public ClaimDetailResponse create(Actor actor, CreateClaimRequest request) {
        Policy policy = policies.findById(request.policyNumber())
                .orElseThrow(() -> new BusinessRuleException("Policy " + request.policyNumber() + " not found"));
        UUID teamId = teams.findByMarketCode(policy.getMarketCode())
                .orElseThrow(() -> new BusinessRuleException("No claims team for market " + policy.getMarketCode()))
                .getId();
        String reference = "CLM-%s-%06d".formatted(policy.getMarketCode(), claims.nextReferenceNumber());
        Claim claim = Claim.submit(actor, policy, teamId, reference, request.type(), request.incidentDate(),
                request.incidentLocation(), request.description(), Money.parse(request.claimedAmount()));
        claims.saveAndFlush(claim);
        return mapper.toDetail(claim, actor);
    }

    @Transactional(readOnly = true)
    public PageResponse<ClaimSummaryResponse> list(Actor actor, ClaimStatus status, AssignedTo assignedTo,
                                                   String market, int page, int size) {
        Specification<Claim> spec = (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            switch (actor.role()) {
                case CLAIMANT -> p.add(cb.equal(root.get("claimantId"), actor.id()));
                case OFFICER -> p.add(cb.equal(root.get("teamId"), actor.teamId()));
                case MANAGER -> { }
            }
            if (status != null) {
                p.add(cb.equal(root.get("status"), status));
            }
            if (assignedTo == AssignedTo.ME) {
                p.add(cb.equal(root.get("assignedOfficerId"), actor.id()));
            } else if (assignedTo == AssignedTo.UNASSIGNED) {
                p.add(cb.isNull(root.get("assignedOfficerId")));
            }
            if (market != null && !market.isBlank()) {
                p.add(cb.equal(root.get("marketCode"), market.toUpperCase()));
            }
            return cb.and(p.toArray(Predicate[]::new));
        };
        var result = claims.findAll(spec, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE),
                Sort.by(Sort.Direction.DESC, "createdAt")));
        return new PageResponse<>(mapper.toSummaries(result.getContent()), result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public ClaimDetailResponse get(Actor actor, UUID id) {
        return mapper.toDetail(visibleClaim(actor, id), actor);
    }

    public ClaimDetailResponse assign(Actor actor, UUID id, long expectedVersion, UUID officerId) {
        return execute(actor, id, expectedVersion, claim -> {
            UUID target = officerId != null ? officerId : actor.id();
            AppUser officer = users.findById(target)
                    .orElseThrow(() -> new BusinessRuleException("Officer " + target + " not found"));
            claim.assign(actor, officer.toActor());
        });
    }

    public ClaimDetailResponse setReserve(Actor actor, UUID id, long expectedVersion, BigDecimal amount) {
        return execute(actor, id, expectedVersion, claim -> claim.setReserve(actor, amount));
    }

    public ClaimDetailResponse requestInfo(Actor actor, UUID id, long expectedVersion, String question) {
        return execute(actor, id, expectedVersion, claim -> claim.requestInfo(actor, question));
    }

    public ClaimDetailResponse respondToInfo(Actor actor, UUID id, UUID requestId, long expectedVersion, String response) {
        return execute(actor, id, expectedVersion, claim -> claim.respondToInfo(actor, requestId, response));
    }

    public ClaimDetailResponse approve(Actor actor, UUID id, long expectedVersion) {
        return execute(actor, id, expectedVersion, claim -> claim.approve(actor));
    }

    public ClaimDetailResponse settle(Actor actor, UUID id, long expectedVersion, BigDecimal amount) {
        return execute(actor, id, expectedVersion, claim -> claim.settle(actor, amount));
    }

    public ClaimDetailResponse reject(Actor actor, UUID id, long expectedVersion, String reason) {
        return execute(actor, id, expectedVersion, claim -> claim.reject(actor, reason));
    }

    private ClaimDetailResponse execute(Actor actor, UUID id, long expectedVersion, Consumer<Claim> command) {
        Claim claim = visibleClaim(actor, id);
        claim.requireVersion(expectedVersion);
        command.accept(claim);
        claims.saveAndFlush(claim);
        return mapper.toDetail(claim, actor);
    }

    private Claim visibleClaim(Actor actor, UUID id) {
        return claims.findById(id)
                .filter(c -> c.isVisibleTo(actor))
                .orElseThrow(() -> new NotFoundException("Claim not found"));
    }

    public enum AssignedTo { ME, UNASSIGNED }
}
