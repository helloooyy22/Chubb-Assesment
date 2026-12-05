package com.example.claims.claims.web.dto;

import com.example.claims.claims.domain.ClaimStatus;
import com.example.claims.claims.domain.ClaimType;
import java.time.Instant;
import java.util.UUID;

public record ClaimSummaryResponse(UUID id, String reference, ClaimType type, String marketCode, String currency,
                                   ClaimStatus status, String claimedAmount, String reserveAmount, String claimantName,
                                   UUID assignedOfficerId, String assignedOfficerName, Instant createdAt,
                                   Instant lastActivityAt, long version) {
}
