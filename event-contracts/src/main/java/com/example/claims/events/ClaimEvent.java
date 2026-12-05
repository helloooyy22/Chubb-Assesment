package com.example.claims.events;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** Payloads carried inside {@link EventEnvelope}; the envelope's eventType is the record's simple name. */
public sealed interface ClaimEvent {

    default String eventType() {
        return getClass().getSimpleName();
    }

    record ClaimSubmitted(String reference, String marketCode, String currency, String type, BigDecimal claimedAmount,
                          UUID teamId, Instant createdAt) implements ClaimEvent {
    }

    record ClaimAssigned(UUID officerId, String officerName) implements ClaimEvent {
    }

    record ClaimReserveChanged(BigDecimal reserveAmount, BigDecimal previousReserve) implements ClaimEvent {
    }

    record ClaimStatusChanged(String fromStatus, String toStatus, String reason) implements ClaimEvent {
    }

    record ClaimSettled(BigDecimal settledAmount) implements ClaimEvent {
    }
}
