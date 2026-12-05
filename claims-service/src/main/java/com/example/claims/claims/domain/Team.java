package com.example.claims.claims.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "team")
public class Team {

    @Id
    private UUID id;
    private String name;
    @Column(name = "market_code", length = 2)
    @JdbcTypeCode(SqlTypes.CHAR)
    private String marketCode;

    protected Team() {
    }

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getMarketCode() { return marketCode; }
}
