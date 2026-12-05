package com.example.claims.claims.security;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Shared HMAC secret (also used by reporting-service) and token lifetime. */
@ConfigurationProperties("app.jwt")
public record JwtProperties(String secret, @DefaultValue("8h") Duration ttl) {
}
