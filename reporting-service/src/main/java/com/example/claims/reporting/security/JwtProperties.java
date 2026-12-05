package com.example.claims.reporting.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** The HMAC secret shared with claims-service (a real deployment would use an IdP's JWKS instead). */
@ConfigurationProperties("app.jwt")
public record JwtProperties(String secret) {
}
