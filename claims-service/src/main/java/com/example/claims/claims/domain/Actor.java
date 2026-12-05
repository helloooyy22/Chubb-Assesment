package com.example.claims.claims.domain;

import java.util.UUID;

/** The authenticated caller, as the domain sees it. teamId is null for claimants and managers. */
public record Actor(UUID id, Role role, UUID teamId) {
}
