package com.example.claims.claims.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "claim_history")
public class ClaimHistory {

    @Id
    private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "claim_id")
    private Claim claim;
    @Enumerated(EnumType.STRING)
    @Column(name = "from_status")
    private ClaimStatus fromStatus;
    @Enumerated(EnumType.STRING)
    @Column(name = "to_status")
    private ClaimStatus toStatus;
    @Column(name = "actor_id")
    private UUID actorId;
    private String reason;
    private Instant at;

    protected ClaimHistory() {
    }

    ClaimHistory(Claim claim, ClaimStatus from, ClaimStatus to, UUID actorId, String reason, Instant at) {
        this.id = UUID.randomUUID();
        this.claim = claim;
        this.fromStatus = from;
        this.toStatus = to;
        this.actorId = actorId;
        this.reason = reason;
        this.at = at;
    }

    public ClaimStatus getFromStatus() { return fromStatus; }
    public ClaimStatus getToStatus() { return toStatus; }
    public UUID getActorId() { return actorId; }
    public String getReason() { return reason; }
    public Instant getAt() { return at; }
}
