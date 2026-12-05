package com.example.claims.reporting.dashboard;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Response shapes of contract section 5. Money is a 2-decimal string. */
public final class DashboardDtos {

    private DashboardDtos() {
    }

    public record Exposure(Instant asOf, List<MarketExposure> byMarket, List<StatusCount> byStatus) {
    }

    public record MarketExposure(String marketCode, String currency, long openCount, String outstanding) {
    }

    public record StatusCount(String status, long count) {
    }

    public record Workload(Instant asOf, List<OfficerWorkload> officers) {
    }

    public record OfficerWorkload(UUID officerId, String officerName, UUID teamId, String marketCode, long openCount,
                                  long awaitingInfoCount, Long oldestOpenDays, long idleCount) {
    }
}
