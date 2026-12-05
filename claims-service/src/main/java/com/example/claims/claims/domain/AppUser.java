package com.example.claims.claims.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "app_user")
public class AppUser {

    @Id
    private UUID id;
    private String name;
    private String email;
    @Column(name = "password_hash")
    private String passwordHash;
    @Enumerated(EnumType.STRING)
    private Role role;
    @Column(name = "team_id")
    private UUID teamId;
    @Column(name = "market_code", length = 2)
    @JdbcTypeCode(SqlTypes.CHAR)
    private String marketCode;

    protected AppUser() {
    }

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public Role getRole() { return role; }
    public UUID getTeamId() { return teamId; }
    public String getMarketCode() { return marketCode; }

    public Actor toActor() {
        return new Actor(id, role, teamId);
    }
}
