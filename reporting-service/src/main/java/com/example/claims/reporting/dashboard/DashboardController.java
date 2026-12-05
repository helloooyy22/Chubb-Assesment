package com.example.claims.reporting.dashboard;

import com.example.claims.reporting.dashboard.DashboardDtos.Exposure;
import com.example.claims.reporting.dashboard.DashboardDtos.Workload;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/dashboard")
class DashboardController {

    private final DashboardService service;

    DashboardController(DashboardService service) {
        this.service = service;
    }

    @GetMapping("/exposure")
    Exposure exposure(@AuthenticationPrincipal Jwt jwt) {
        return service.exposure(scope(jwt));
    }

    @GetMapping("/workload")
    Workload workload(@AuthenticationPrincipal Jwt jwt) {
        return service.workload(scope(jwt));
    }

    /** Managers see every team; officers only their own. */
    private static UUID scope(Jwt jwt) {
        if ("MANAGER".equals(jwt.getClaimAsString("role"))) {
            return null;
        }
        return UUID.fromString(jwt.getClaimAsString("teamId"));
    }
}
