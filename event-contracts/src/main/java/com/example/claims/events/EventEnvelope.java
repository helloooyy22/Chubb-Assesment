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
}
