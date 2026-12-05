package com.example.claims.events;

import java.time.Instant;
import java.util.UUID;

/** Wire format of every message on claims.claim-events (spec section 8). */
public record EventEnvelope<T>(
        UUID eventId,
        String eventType,
        int schemaVersion,
        Instant occurredAt,
        UUID claimId,
        UUID actorId,
        T payload) {

    public static final String TOPIC = "claims.claim-events";
    public static final int SCHEMA_VERSION = 1;

    public static EventEnvelope<ClaimEvent> of(UUID claimId, UUID actorId, Instant occurredAt, ClaimEvent payload) {
        return new EventEnvelope<>(UUID.randomUUID(), payload.eventType(), SCHEMA_VERSION, occurredAt, claimId,
                actorId, payload);
    }
}
