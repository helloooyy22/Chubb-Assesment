package com.example.claims.claims.web;

import com.example.claims.claims.domain.ClaimStatus;
import com.example.claims.claims.security.CurrentUser;
import com.example.claims.claims.service.ClaimService;
import com.example.claims.claims.service.ClaimService.AssignedTo;
import com.example.claims.claims.web.dto.ClaimDetailResponse;
import com.example.claims.claims.web.dto.ClaimSummaryResponse;
import com.example.claims.claims.web.dto.Commands;
import com.example.claims.claims.web.dto.CreateClaimRequest;
import com.example.claims.claims.web.dto.Money;
import com.example.claims.claims.web.dto.PageResponse;
import com.example.claims.claims.web.dto.PolicyResponse;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
class ClaimController {

    private final ClaimService service;

    ClaimController(ClaimService service) {
        this.service = service;
    }

    @GetMapping("/me/policies")
    List<PolicyResponse> myPolicies(@AuthenticationPrincipal Jwt jwt) {
        return service.policiesOf(CurrentUser.actor(jwt));
    }

    @PostMapping("/claims")
    ResponseEntity<ClaimDetailResponse> create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateClaimRequest request) {
        ClaimDetailResponse created = service.create(CurrentUser.actor(jwt), request);
        return ResponseEntity.created(URI.create("/api/v1/claims/" + created.id())).body(created);
    }

    @GetMapping("/claims")
    PageResponse<ClaimSummaryResponse> list(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) ClaimStatus status,
            @RequestParam(required = false) String assignedTo,
            @RequestParam(required = false) String market,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return service.list(CurrentUser.actor(jwt), status, parseAssignedTo(assignedTo), market, page, size);
    }

    @GetMapping("/claims/{id}")
    ClaimDetailResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.get(CurrentUser.actor(jwt), id);
    }

    @PostMapping("/claims/{id}/assign")
    ClaimDetailResponse assign(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Commands.Assign body) {
        return service.assign(CurrentUser.actor(jwt), id, body.expectedVersion(), body.officerId());
    }

    @PutMapping("/claims/{id}/reserve")
    ClaimDetailResponse setReserve(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Commands.SetReserve body) {
        return service.setReserve(CurrentUser.actor(jwt), id, body.expectedVersion(), Money.parse(body.amount()));
    }

    @PostMapping("/claims/{id}/info-requests")
    @ResponseStatus(HttpStatus.CREATED)
    ClaimDetailResponse requestInfo(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Commands.RequestInfo body) {
        return service.requestInfo(CurrentUser.actor(jwt), id, body.expectedVersion(), body.question());
    }

    @PostMapping("/claims/{id}/info-requests/{requestId}/response")
    ClaimDetailResponse respond(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable UUID requestId,
            @Valid @RequestBody Commands.RespondInfo body) {
        return service.respondToInfo(CurrentUser.actor(jwt), id, requestId, body.expectedVersion(), body.response());
    }

    @PostMapping("/claims/{id}/approve")
    ClaimDetailResponse approve(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Commands.Approve body) {
        return service.approve(CurrentUser.actor(jwt), id, body.expectedVersion());
    }

    @PostMapping("/claims/{id}/settle")
    ClaimDetailResponse settle(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Commands.Settle body) {
        return service.settle(CurrentUser.actor(jwt), id, body.expectedVersion(), Money.parse(body.settledAmount()));
    }

    @PostMapping("/claims/{id}/reject")
    ClaimDetailResponse reject(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Commands.Reject body) {
        return service.reject(CurrentUser.actor(jwt), id, body.expectedVersion(), body.reason());
    }

    private static AssignedTo parseAssignedTo(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return switch (value) {
            case "me" -> AssignedTo.ME;
            case "unassigned" -> AssignedTo.UNASSIGNED;
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "assignedTo must be 'me' or 'unassigned'");
        };
    }
}
