package com.example.claims.claims.web.dto;

import com.example.claims.claims.domain.AppUser;
import com.example.claims.claims.domain.Role;
import java.util.UUID;

public record UserInfo(UUID id, String name, String email, Role role, UUID teamId, String marketCode) {

    public static UserInfo from(AppUser user) {
        return new UserInfo(user.getId(), user.getName(), user.getEmail(), user.getRole(), user.getTeamId(),
                user.getMarketCode());
    }
}
