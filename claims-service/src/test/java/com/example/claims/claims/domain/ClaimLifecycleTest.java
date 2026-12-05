package com.example.claims.claims.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.function.BiConsumer;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.test.util.ReflectionTestUtils;

class ClaimLifecycleTest {

    static final UUID TEAM = UUID.randomUUID();
    static final Actor CLAIMANT = new Actor(UUID.randomUUID(), Role.CLAIMANT, null);
    static final Actor OTHER_CLAIMANT = new Actor(UUID.randomUUID(), Role.CLAIMANT, null);
    static final Actor ASSIGNED = new Actor(UUID.randomUUID(), Role.OFFICER, TEAM);
    static final Actor UNASSIGNED = new Actor(UUID.randomUUID(), Role.OFFICER, TEAM);
    static final Actor OTHER_TEAM_OFFICER = new Actor(UUID.randomUUID(), Role.OFFICER, UUID.randomUUID());
    static final Actor MANAGER = new Actor(UUID.randomUUID(), Role.MANAGER, null);

    static Policy policy(UUID holder, LocalDate from, LocalDate to) {
        Policy p = newInstance(Policy.class);
        ReflectionTestUtils.setField(p, "policyNumber", "POL-TEST");
        ReflectionTestUtils.setField(p, "holderId", holder);
        ReflectionTestUtils.setField(p, "marketCode", "SG");
        ReflectionTestUtils.setField(p, "productType", ClaimType.MOTOR);
        ReflectionTestUtils.setField(p, "currency", "SGD");
        ReflectionTestUtils.setField(p, "sumInsured", new BigDecimal("10000.00"));
        ReflectionTestUtils.setField(p, "validFrom", from);
        ReflectionTestUtils.setField(p, "validTo", to);
        return p;
    }

    static <T> T newInstance(Class<T> type) {
        try {
            var ctor = type.getDeclaredConstructor();
            ctor.setAccessible(true);
            return ctor.newInstance();
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    static Policy activePolicy() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        return policy(CLAIMANT.id(), today.minusYears(1), today.plusYears(1));
    }

    static Claim submitted() {
        return Claim.submit(CLAIMANT, activePolicy(), TEAM, "CLM-SG-000001", ClaimType.MOTOR,
                LocalDate.now(ZoneOffset.UTC).minusDays(1), "Orchard Road", "Rear-ended at the lights", new BigDecimal("5000"));
    }

    /** Builds a claim in the given status using only legitimate transitions. A reserve is always set once under review. */
    static Claim claimIn(ClaimStatus status) {
        Claim c = submitted();
        if (status == ClaimStatus.SUBMITTED) {
            return c;
        }
        c.assign(ASSIGNED, ASSIGNED);
        c.setReserve(ASSIGNED, new BigDecimal("4000"));
        switch (status) {
            case AWAITING_INFO -> c.requestInfo(ASSIGNED, "Please send photos");
            case APPROVED -> c.approve(ASSIGNED);
            case SETTLED -> {
                c.approve(ASSIGNED);
                c.settle(ASSIGNED, new BigDecimal("3900"));
            }
            case REJECTED -> c.reject(ASSIGNED, "Not covered");
            default -> { }
        }
        return c;
    }

    static final List<Actor> ACTORS = List.of(ASSIGNED, UNASSIGNED, OTHER_TEAM_OFFICER, CLAIMANT, OTHER_CLAIMANT, MANAGER);

    static void invoke(Claim c, ClaimAction action, Actor actor) {
        switch (action) {
            case ASSIGN -> c.assign(actor, actor.role() == Role.OFFICER ? actor : ASSIGNED);
            case SET_RESERVE -> c.setReserve(actor, new BigDecimal("1234.50"));
            case REQUEST_INFO -> c.requestInfo(actor, "Any photos?");
            case RESPOND_INFO -> {
                UUID requestId = c.getInfoRequests().isEmpty() ? UUID.randomUUID() : c.getInfoRequests().get(0).getId();
                c.respondToInfo(actor, requestId, "Here they are");
            }
            case APPROVE -> c.approve(actor);
            case SETTLE -> c.settle(actor, new BigDecimal("100"));
            case REJECT -> c.reject(actor, "Not covered");
        }
    }

    static Stream<Arguments> everyStatusActionAndActor() {
        return Stream.of(ClaimStatus.values()).flatMap(status ->
                Stream.of(ClaimAction.values()).flatMap(action ->
                        ACTORS.stream().map(actor -> Arguments.of(status, action, actor))));
    }

    @ParameterizedTest(name = "{0} {1} by {2}")
    @MethodSource("everyStatusActionAndActor")
    void actionSucceedsExactlyWhenListedAsAllowed(ClaimStatus status, ClaimAction action, Actor actor) {
        boolean listed = claimIn(status).allowedActionsFor(actor).contains(action);
        Claim c = claimIn(status);

        if (listed) {
            invoke(c, action, actor);
            assertThat(c.getHistory()).isNotEmpty();
        } else {
            assertThatThrownBy(() -> invoke(c, action, actor)).isInstanceOf(InvalidTransitionException.class);
        }
    }

    @Test
    void allowedActionsMatchContractTable() {
        assertThat(claimIn(ClaimStatus.SUBMITTED).allowedActionsFor(UNASSIGNED)).containsExactly(ClaimAction.ASSIGN);
        assertThat(claimIn(ClaimStatus.SUBMITTED).allowedActionsFor(MANAGER)).containsExactly(ClaimAction.ASSIGN);
        assertThat(claimIn(ClaimStatus.SUBMITTED).allowedActionsFor(OTHER_TEAM_OFFICER)).isEmpty();
        assertThat(claimIn(ClaimStatus.SUBMITTED).allowedActionsFor(CLAIMANT)).isEmpty();
        assertThat(claimIn(ClaimStatus.UNDER_REVIEW).allowedActionsFor(ASSIGNED)).containsExactly(
                ClaimAction.SET_RESERVE, ClaimAction.REQUEST_INFO, ClaimAction.APPROVE, ClaimAction.REJECT);
        assertThat(claimIn(ClaimStatus.UNDER_REVIEW).allowedActionsFor(UNASSIGNED)).isEmpty();
        assertThat(claimIn(ClaimStatus.AWAITING_INFO).allowedActionsFor(ASSIGNED)).containsExactly(ClaimAction.SET_RESERVE);
        assertThat(claimIn(ClaimStatus.AWAITING_INFO).allowedActionsFor(CLAIMANT)).containsExactly(ClaimAction.RESPOND_INFO);
        assertThat(claimIn(ClaimStatus.APPROVED).allowedActionsFor(ASSIGNED)).containsExactly(ClaimAction.SET_RESERVE, ClaimAction.SETTLE);
        assertThat(claimIn(ClaimStatus.SETTLED).allowedActionsFor(ASSIGNED)).isEmpty();
        assertThat(claimIn(ClaimStatus.REJECTED).allowedActionsFor(ASSIGNED)).isEmpty();
    }

    @Test
    void approveIsOnlyListedOnceAReserveExists() {
        Claim c = submitted();
        c.assign(ASSIGNED, ASSIGNED);

        assertThat(c.allowedActionsFor(ASSIGNED)).doesNotContain(ClaimAction.APPROVE);
        assertThatThrownBy(() -> c.approve(ASSIGNED)).isInstanceOf(BusinessRuleException.class);

        c.setReserve(ASSIGNED, new BigDecimal("100"));
        assertThat(c.allowedActionsFor(ASSIGNED)).contains(ClaimAction.APPROVE);
    }

    @Test
    void everyTransitionWritesHistoryAndTouchesActivity() {
        Claim c = claimIn(ClaimStatus.SETTLED);

        assertThat(c.getHistory()).extracting(ClaimHistory::getToStatus).containsExactly(
                ClaimStatus.SUBMITTED, ClaimStatus.UNDER_REVIEW, ClaimStatus.UNDER_REVIEW,
                ClaimStatus.APPROVED, ClaimStatus.SETTLED);
        assertThat(c.getSettledAmount()).isEqualByComparingTo("3900.00");
        assertThat(c.getLastActivityAt()).isAfterOrEqualTo(c.getCreatedAt());
    }

    @Test
    void infoRequestRoundTripAndSingleAnswer() {
        Claim c = claimIn(ClaimStatus.AWAITING_INFO);
        UUID requestId = c.getInfoRequests().get(0).getId();

        c.respondToInfo(CLAIMANT, requestId, "Photos attached");

        assertThat(c.getStatus()).isEqualTo(ClaimStatus.UNDER_REVIEW);
        assertThat(c.getInfoRequests().get(0).getResponse()).isEqualTo("Photos attached");
        assertThatThrownBy(() -> c.respondToInfo(CLAIMANT, requestId, "again")).isInstanceOf(InvalidTransitionException.class);
    }

    @Test
    void unknownInfoRequestIsNotFound() {
        Claim c = claimIn(ClaimStatus.AWAITING_INFO);

        assertThatThrownBy(() -> c.respondToInfo(CLAIMANT, UUID.randomUUID(), "x")).isInstanceOf(NotFoundException.class);
    }

    @Test
    void officerCanOnlyAssignThemselves() {
        Claim c = submitted();

        assertThatThrownBy(() -> c.assign(UNASSIGNED, ASSIGNED)).isInstanceOf(BusinessRuleException.class);
        c.assign(MANAGER, ASSIGNED);
        assertThat(c.getAssignedOfficerId()).isEqualTo(ASSIGNED.id());
    }

    @Test
    void managerCannotAssignOfficerOfAnotherTeam() {
        assertThatThrownBy(() -> submitted().assign(MANAGER, OTHER_TEAM_OFFICER)).isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void rejectNeedsReasonAndSettleNeedsPositiveAmount() {
        assertThatThrownBy(() -> claimIn(ClaimStatus.UNDER_REVIEW).reject(ASSIGNED, " ")).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> claimIn(ClaimStatus.APPROVED).settle(ASSIGNED, BigDecimal.ZERO)).isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void staleVersionIsRejected() {
        Claim c = submitted();
        ReflectionTestUtils.setField(c, "version", 3L);

        c.requireVersion(3);
        assertThatThrownBy(() -> c.requireVersion(2)).isInstanceOf(StaleVersionException.class);
    }

    @Test
    void submitEnforcesPolicyRules() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        Policy expired = policy(CLAIMANT.id(), today.minusYears(3), today.minusYears(1));

        assertThatThrownBy(() -> Claim.submit(CLAIMANT, expired, TEAM, "R", ClaimType.MOTOR, today.minusYears(2), "x", "long enough text", BigDecimal.TEN))
                .isInstanceOf(BusinessRuleException.class).hasMessageContaining("not active");
        assertThatThrownBy(() -> Claim.submit(CLAIMANT, activePolicy(), TEAM, "R", ClaimType.MOTOR, today, "x", "long enough text", new BigDecimal("10000.01")))
                .isInstanceOf(BusinessRuleException.class).hasMessageContaining("sum insured");
        assertThatThrownBy(() -> Claim.submit(CLAIMANT, activePolicy(), TEAM, "R", ClaimType.PROPERTY, today, "x", "long enough text", BigDecimal.TEN))
                .isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> Claim.submit(CLAIMANT, activePolicy(), TEAM, "R", ClaimType.MOTOR, today.plusDays(1), "x", "long enough text", BigDecimal.TEN))
                .isInstanceOf(BusinessRuleException.class).hasMessageContaining("future");
        assertThatThrownBy(() -> Claim.submit(OTHER_CLAIMANT, activePolicy(), TEAM, "R", ClaimType.MOTOR, today, "x", "long enough text", BigDecimal.TEN))
                .isInstanceOf(BusinessRuleException.class).hasMessageContaining("does not belong");
    }

    @Test
    void visibilityFollowsOwnershipAndTeam() {
        Claim c = submitted();

        assertThat(c.isVisibleTo(CLAIMANT)).isTrue();
        assertThat(c.isVisibleTo(OTHER_CLAIMANT)).isFalse();
        assertThat(c.isVisibleTo(UNASSIGNED)).isTrue();
        assertThat(c.isVisibleTo(OTHER_TEAM_OFFICER)).isFalse();
        assertThat(c.isVisibleTo(MANAGER)).isTrue();
    }
}
