package com.example.claims.claims.domain;

public enum ClaimStatus {
    SUBMITTED, UNDER_REVIEW, AWAITING_INFO, APPROVED, SETTLED, REJECTED;

    public boolean isOpenExposure() {
        return this == UNDER_REVIEW || this == AWAITING_INFO || this == APPROVED;
    }
}
