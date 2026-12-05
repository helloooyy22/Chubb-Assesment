package com.example.claims.claims.web.dto;

import java.time.Instant;

public record LoginResponse(String token, Instant expiresAt, UserInfo user) {
}
