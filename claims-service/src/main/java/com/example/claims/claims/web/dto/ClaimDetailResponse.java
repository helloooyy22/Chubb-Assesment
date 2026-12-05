package com.example.claims.claims.web.dto;

import com.example.claims.claims.domain.ClaimAction;
import com.example.claims.claims.domain.ClaimStatus;
import com.example.claims.claims.domain.ClaimType;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** ClaimSummary plus detail fields, flattened as in contract section 3. */
public record ClaimDetailResponse(UUID id, String reference, ClaimType type, String marketCode, String currency,
                                  ClaimStatus status, String claimedAmount, String reserveAmount, String claimantName,
                                  UUID assignedOfficerId, String assignedOfficerName, Instant createdAt,
                                  Instant lastActivityAt, long version,
                                  String policyNumber, LocalDate incidentDate, String incidentLocation,
                                  String description, String settledAmount, String rejectionReason,
                                  List<HistoryEntry> history, List<InfoRequestEntry> infoRequests,
                                  List<ClaimAction> allowedActions) {

    public record HistoryEntry(ClaimStatus fromStatus, ClaimStatus toStatus, String actorName, String reason, Instant at) {
    }

    public record InfoRequestEntry(UUID id, String question, String requestedByName, Instant requestedAt,
                                   String response, Instant respondedAt) {
    }
}
