package com.example.claims.claims.security;

import com.example.claims.claims.domain.Actor;
import com.example.claims.claims.domain.Role;
import java.util.UUID;
import org.springframework.security.oauth2.jwt.Jwt;

/** Builds the domain {@link Actor} from the validated JWT. */
public final class CurrentUser {

    private CurrentUser() {
    }

    public static Actor actor(Jwt jwt) {
        String teamId = jwt.getClaimAsString("teamId");
        return new Actor(UUID.fromString(jwt.getSubject()), Role.valueOf(jwt.getClaimAsString("role")),
                teamId == null ? null : UUID.fromString(teamId));
    }
}
