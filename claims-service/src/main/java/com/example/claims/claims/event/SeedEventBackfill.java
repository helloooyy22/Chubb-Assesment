package com.example.claims.claims.event;

import com.example.claims.claims.domain.AppUser;
import com.example.claims.claims.domain.Claim;
import com.example.claims.claims.domain.ClaimStatus;
import com.example.claims.claims.repository.ClaimRepository;
import com.example.claims.claims.repository.UserRepository;
import com.example.claims.events.ClaimEvent;
import com.example.claims.events.EventEnvelope;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Publishes a snapshot of events for claims that predate event publishing (the seeded claims), so the
 * reporting projections and the event log agree with the database. Runs once per claim; the marker row
 * is written in the same transaction, and the events are sent after it commits.
 */
@Component
class SeedEventBackfill implements ApplicationRunner {

    private final ClaimRepository claims;
    private final UserRepository users;
    private final JdbcClient jdbc;
    private final ClaimEventPublisher publisher;
    private final TransactionTemplate tx;

    SeedEventBackfill(ClaimRepository claims, UserRepository users, JdbcClient jdbc, ClaimEventPublisher publisher,
                      TransactionTemplate tx) {
        this.claims = claims;
        this.users = users;
        this.jdbc = jdbc;
        this.publisher = publisher;
        this.tx = tx;
    }

    @Override
    public void run(ApplicationArguments args) {
        tx.executeWithoutResult(status -> {
            Set<UUID> done = new HashSet<>(jdbc.sql("select claim_id from event_backfill").query(UUID.class).list());
            for (Claim claim : claims.findAll()) {
                if (!done.contains(claim.getId())) {
                    snapshot(claim);
                    jdbc.sql("insert into event_backfill (claim_id, published_at) values (?, now())")
                            .param(claim.getId()).update();
                }
            }
        });
    }

    private void snapshot(Claim c) {
        UUID actor = c.getClaimantId();
        raise(c, actor, c.getCreatedAt(), new ClaimEvent.ClaimSubmitted(c.getReference(), c.getMarketCode(),
                c.getCurrency(), c.getType().name(), c.getClaimedAmount(), c.getTeamId(), c.getCreatedAt()));
        if (c.getAssignedOfficerId() != null) {
            String name = users.findById(c.getAssignedOfficerId()).map(AppUser::getName).orElse(null);
            raise(c, c.getAssignedOfficerId(), c.getLastActivityAt(), new ClaimEvent.ClaimAssigned(c.getAssignedOfficerId(), name));
        }
        if (c.getReserveAmount() != null) {
            raise(c, c.getAssignedOfficerId(), c.getLastActivityAt(),
                    new ClaimEvent.ClaimReserveChanged(c.getReserveAmount(), null));
        }
        if (c.getStatus() != ClaimStatus.SUBMITTED) {
            raise(c, c.getAssignedOfficerId(), c.getLastActivityAt(),
                    new ClaimEvent.ClaimStatusChanged(ClaimStatus.SUBMITTED.name(), c.getStatus().name(), null));
        }
        if (c.getStatus() == ClaimStatus.SETTLED) {
            raise(c, c.getAssignedOfficerId(), c.getLastActivityAt(), new ClaimEvent.ClaimSettled(c.getSettledAmount()));
        }
    }

    private void raise(Claim c, UUID actor, Instant at, ClaimEvent payload) {
        publisher.raise(EventEnvelope.of(c.getId(), actor, at, payload));
    }
}
