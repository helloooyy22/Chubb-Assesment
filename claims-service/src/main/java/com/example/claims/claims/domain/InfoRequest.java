package com.example.claims.claims.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "info_request")
public class InfoRequest {

    @Id
    private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "claim_id")
    private Claim claim;
    @Column(name = "requested_by")
    private UUID requestedBy;
    private String question;
    @Column(name = "requested_at")
    private Instant requestedAt;
    private String response;
    @Column(name = "responded_at")
    private Instant respondedAt;

    protected InfoRequest() {
    }

    InfoRequest(Claim claim, UUID requestedBy, String question, Instant requestedAt) {
        this.id = UUID.randomUUID();
        this.claim = claim;
        this.requestedBy = requestedBy;
        this.question = question;
        this.requestedAt = requestedAt;
    }

    boolean isOpen() {
        return response == null;
    }

    void answer(String response, Instant at) {
        this.response = response;
        this.respondedAt = at;
    }

    public UUID getId() { return id; }
    public UUID getRequestedBy() { return requestedBy; }
    public String getQuestion() { return question; }
    public Instant getRequestedAt() { return requestedAt; }
    public String getResponse() { return response; }
    public Instant getRespondedAt() { return respondedAt; }
}
