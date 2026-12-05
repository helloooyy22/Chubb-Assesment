package com.example.claims.claims.web.dto;

import com.example.claims.claims.domain.ClaimType;
import com.example.claims.claims.domain.Policy;
import java.time.LocalDate;

public record PolicyResponse(String policyNumber, ClaimType productType, String marketCode, String currency,
                             String sumInsured, LocalDate validFrom, LocalDate validTo, boolean active) {

    public static PolicyResponse from(Policy p) {
        return new PolicyResponse(p.getPolicyNumber(), p.getProductType(), p.getMarketCode(), p.getCurrency(),
                Money.format(p.getSumInsured()), p.getValidFrom(), p.getValidTo(), p.isActive());
    }
}
