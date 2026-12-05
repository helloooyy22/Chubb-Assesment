package com.example.claims.claims.service;

import com.example.claims.claims.domain.Actor;
import com.example.claims.claims.domain.AppUser;
import com.example.claims.claims.domain.Claim;
import com.example.claims.claims.repository.UserRepository;
import com.example.claims.claims.web.dto.ClaimDetailResponse;
import com.example.claims.claims.web.dto.ClaimDetailResponse.HistoryEntry;
import com.example.claims.claims.web.dto.ClaimDetailResponse.InfoRequestEntry;
import com.example.claims.claims.web.dto.ClaimSummaryResponse;
import com.example.claims.claims.web.dto.Money;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Maps claims to contract DTOs, resolving user names with one batch query per call (no N+1). */
@Component
class ClaimMapper {

    private final UserRepository users;

    ClaimMapper(UserRepository users) {
        this.users = users;
    }

    List<ClaimSummaryResponse> toSummaries(Collection<Claim> claims) {
        Set<UUID> ids = new HashSet<>();
        claims.forEach(c -> {
            ids.add(c.getClaimantId());
            if (c.getAssignedOfficerId() != null) {
                ids.add(c.getAssignedOfficerId());
            }
        });
        Map<UUID, String> names = names(ids);
        return claims.stream().map(c -> summary(c, names)).toList();
    }

    ClaimDetailResponse toDetail(Claim c, Actor caller) {
        Set<UUID> ids = new HashSet<>();
        ids.add(c.getClaimantId());
        if (c.getAssignedOfficerId() != null) {
            ids.add(c.getAssignedOfficerId());
        }
        c.getHistory().forEach(h -> ids.add(h.getActorId()));
        c.getInfoRequests().forEach(r -> ids.add(r.getRequestedBy()));
        Map<UUID, String> names = names(ids);

        return new ClaimDetailResponse(c.getId(), c.getReference(), c.getType(), c.getMarketCode(), c.getCurrency(),
                c.getStatus(), Money.format(c.getClaimedAmount()), Money.format(c.getReserveAmount()),
                names.get(c.getClaimantId()), c.getAssignedOfficerId(), name(names, c.getAssignedOfficerId()),
                c.getCreatedAt(), c.getLastActivityAt(), c.getVersion(),
                c.getPolicyNumber(), c.getIncidentDate(), c.getIncidentLocation(), c.getDescription(),
                Money.format(c.getSettledAmount()), c.getRejectionReason(),
                c.getHistory().stream()
                        .map(h -> new HistoryEntry(h.getFromStatus(), h.getToStatus(), names.get(h.getActorId()),
                                h.getReason(), h.getAt()))
                        .toList(),
                c.getInfoRequests().stream()
                        .map(r -> new InfoRequestEntry(r.getId(), r.getQuestion(), names.get(r.getRequestedBy()),
                                r.getRequestedAt(), r.getResponse(), r.getRespondedAt()))
                        .toList(),
                c.allowedActionsFor(caller));
    }

    private ClaimSummaryResponse summary(Claim c, Map<UUID, String> names) {
        return new ClaimSummaryResponse(c.getId(), c.getReference(), c.getType(), c.getMarketCode(), c.getCurrency(),
                c.getStatus(), Money.format(c.getClaimedAmount()), Money.format(c.getReserveAmount()),
                names.get(c.getClaimantId()), c.getAssignedOfficerId(), name(names, c.getAssignedOfficerId()),
                c.getCreatedAt(), c.getLastActivityAt(), c.getVersion());
    }

    private static String name(Map<UUID, String> names, UUID id) {
        return id == null ? null : names.get(id);
    }

    private Map<UUID, String> names(Set<UUID> ids) {
        return users.findAllById(ids).stream().collect(Collectors.toMap(AppUser::getId, AppUser::getName));
    }
}
