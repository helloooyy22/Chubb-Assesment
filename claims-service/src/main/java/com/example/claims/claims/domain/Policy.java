package com.example.claims.claims.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "policy")
public class Policy {

    @Id
    @Column(name = "policy_number")
    private String policyNumber;
    @Column(name = "holder_id")
    private UUID holderId;
    @Column(name = "market_code", length = 2)
    @JdbcTypeCode(SqlTypes.CHAR)
    private String marketCode;
    @Enumerated(EnumType.STRING)
    @Column(name = "product_type")
    private ClaimType productType;
    @Column(length = 3)
    @JdbcTypeCode(SqlTypes.CHAR)
    private String currency;
    @Column(name = "sum_insured")
    private BigDecimal sumInsured;
    @Column(name = "valid_from")
    private LocalDate validFrom;
    @Column(name = "valid_to")
    private LocalDate validTo;

    protected Policy() {
    }

    public String getPolicyNumber() { return policyNumber; }
    public UUID getHolderId() { return holderId; }
    public String getMarketCode() { return marketCode; }
    public ClaimType getProductType() { return productType; }
    public String getCurrency() { return currency; }
    public BigDecimal getSumInsured() { return sumInsured; }
    public LocalDate getValidFrom() { return validFrom; }
    public LocalDate getValidTo() { return validTo; }

    public boolean isActive() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        return !today.isBefore(validFrom) && !today.isAfter(validTo);
    }
}
