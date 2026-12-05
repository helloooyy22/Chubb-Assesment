package com.example.claims.reporting.projection;

import com.example.claims.events.ClaimEvent;
import com.example.claims.events.EventEnvelope;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Applies one event to the projections. The processed_event insert and the projection update share a
 * transaction, so a redelivered event is skipped and a crash cannot leave one without the other.
 */
@Component
public class ClaimEventHandler {

    private static final Logger log = LoggerFactory.getLogger(ClaimEventHandler.class);
    private static final TypeReference<EventEnvelope<JsonNode>> ENVELOPE = new TypeReference<>() { };

    private final JdbcClient jdbc;
    private final JsonMapper json;

    ClaimEventHandler(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    /** Returns true if the event was applied, false if it was a duplicate. */
    @Transactional
    public boolean handle(String message) {
        EventEnvelope<JsonNode> envelope = json.readValue(message, ENVELOPE);

        int inserted = jdbc.sql("insert into processed_event (event_id, processed_at) values (?, now()) on conflict do nothing")
                .param(envelope.eventId()).update();
        if (inserted == 0) {
            log.debug("Skipping duplicate event {}", envelope.eventId());
            return false;
        }
        apply(envelope);
        return true;
    }

    private void apply(EventEnvelope<JsonNode> e) {
        JsonNode payload = e.payload();
        switch (e.eventType()) {
            case "ClaimSubmitted" -> submitted(e, json.treeToValue(payload, ClaimEvent.ClaimSubmitted.class));
            case "ClaimAssigned" -> assigned(e, json.treeToValue(payload, ClaimEvent.ClaimAssigned.class));
            case "ClaimReserveChanged" -> update(e, "reserve_amount = ?",
                    json.treeToValue(payload, ClaimEvent.ClaimReserveChanged.class).reserveAmount());
            case "ClaimStatusChanged" -> update(e, "status = ?",
                    json.treeToValue(payload, ClaimEvent.ClaimStatusChanged.class).toStatus());
            case "ClaimSettled" -> update(e, "");
            default -> log.info("Ignoring unknown event type {}", e.eventType());
        }
    }

    private void submitted(EventEnvelope<JsonNode> e, ClaimEvent.ClaimSubmitted p) {
        jdbc.sql("""
                insert into claim_summary (claim_id, reference, market_code, currency, team_id, status, claimed_amount,
                                           created_at, last_activity_at)
                values (?, ?, ?, ?, ?, 'SUBMITTED', ?, ?, ?)
                on conflict (claim_id) do nothing""")
                .param(e.claimId()).param(p.reference()).param(p.marketCode()).param(p.currency()).param(p.teamId())
                .param(p.claimedAmount()).param(utc(p.createdAt())).param(utc(e.occurredAt()))
                .update();
    }

    private void assigned(EventEnvelope<JsonNode> e, ClaimEvent.ClaimAssigned p) {
        update(e, "officer_id = ?, officer_name = ?", p.officerId(), p.officerName());
        jdbc.sql("""
                insert into officer (officer_id, name, team_id, market_code)
                select ?, ?, team_id, market_code from claim_summary where claim_id = ?
                on conflict (officer_id) do update set name = excluded.name""")
                .param(p.officerId()).param(p.officerName()).param(e.claimId()).update();
    }

    // pgjdbc cannot bind java.time.Instant directly
    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }

    /** Sets columns (if any) and moves last_activity_at forward (never backwards, in case of replayed older events). */
    private void update(EventEnvelope<JsonNode> e, String assignments, Object... values) {
        var statement = jdbc.sql("update claim_summary set " + (assignments.isEmpty() ? "" : assignments + ", ")
                + "last_activity_at = greatest(last_activity_at, ?) where claim_id = ?");
        for (Object value : values) {
            statement = statement.param(value);
        }
        int rows = statement.param(utc(e.occurredAt())).param(e.claimId()).update();
        if (rows == 0) {
            log.warn("Event {} ({}) refers to unknown claim {}", e.eventId(), e.eventType(), e.claimId());
        }
    }
}
