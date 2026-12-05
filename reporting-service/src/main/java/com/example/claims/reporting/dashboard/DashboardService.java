package com.example.claims.reporting.dashboard;

import com.example.claims.reporting.dashboard.DashboardDtos.Exposure;
import com.example.claims.reporting.dashboard.DashboardDtos.MarketExposure;
import com.example.claims.reporting.dashboard.DashboardDtos.OfficerWorkload;
import com.example.claims.reporting.dashboard.DashboardDtos.StatusCount;
import com.example.claims.reporting.dashboard.DashboardDtos.Workload;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Read side. {@code teamId == null} means "all teams" (manager); officers pass their own team. */
@Service
@Transactional(readOnly = true)
class DashboardService {

    /** Statuses whose reserve still counts as liability (spec section 5). */
    private static final String OPEN = "('UNDER_REVIEW', 'AWAITING_INFO', 'APPROVED')";
    private static final List<String> STATUSES =
            List.of("SUBMITTED", "UNDER_REVIEW", "AWAITING_INFO", "APPROVED", "SETTLED", "REJECTED");

    private final JdbcClient jdbc;

    DashboardService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Exposure exposure(UUID teamId) {
        String scope = teamId == null ? "" : " and team_id = :teamId";
        List<MarketExposure> byMarket = query("""
                select market_code, currency, count(*) as open_count,
                       sum(coalesce(reserve_amount, claimed_amount)) as outstanding
                from claim_summary
                where status in %s%s
                group by market_code, currency
                order by market_code, currency""".formatted(OPEN, scope), teamId)
                .query((rs, n) -> new MarketExposure(rs.getString("market_code"), rs.getString("currency"),
                        rs.getLong("open_count"), money(rs.getBigDecimal("outstanding"))))
                .list();

        Map<String, Long> counts = new LinkedHashMap<>();
        STATUSES.forEach(s -> counts.put(s, 0L));
        query("select status, count(*) as n from claim_summary where true" + scope + " group by status", teamId)
                .query((rs, n) -> counts.put(rs.getString("status"), rs.getLong("n")))
                .list();
        List<StatusCount> byStatus = counts.entrySet().stream().map(e -> new StatusCount(e.getKey(), e.getValue())).toList();
        return new Exposure(Instant.now(), byMarket, byStatus);
    }

    Workload workload(UUID teamId) {
        String scope = teamId == null ? "" : " where o.team_id = :teamId";
        List<OfficerWorkload> officers = query("""
                select o.officer_id, o.name, o.team_id, o.market_code,
                       count(c.claim_id) as open_count,
                       count(c.claim_id) filter (where c.status = 'AWAITING_INFO') as awaiting_count,
                       floor(extract(epoch from (now() - min(c.created_at))) / 86400) as oldest_days,
                       count(c.claim_id) filter (where c.last_activity_at < now() - interval '48 hours') as idle_count
                from officer o
                left join claim_summary c on c.officer_id = o.officer_id and c.status in %s
                %s
                group by o.officer_id, o.name, o.team_id, o.market_code
                order by o.market_code, o.name""".formatted(OPEN, scope), teamId)
                .query((rs, n) -> new OfficerWorkload(rs.getObject("officer_id", UUID.class), rs.getString("name"),
                        rs.getObject("team_id", UUID.class), rs.getString("market_code"), rs.getLong("open_count"),
                        rs.getLong("awaiting_count"), rs.getObject("oldest_days") == null ? null : rs.getLong("oldest_days"),
                        rs.getLong("idle_count")))
                .list();
        return new Workload(Instant.now(), officers);
    }

    private JdbcClient.StatementSpec query(String sql, UUID teamId) {
        JdbcClient.StatementSpec spec = jdbc.sql(sql);
        return teamId == null ? spec : spec.param("teamId", teamId);
    }

    private static String money(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP).toPlainString();
    }
}
