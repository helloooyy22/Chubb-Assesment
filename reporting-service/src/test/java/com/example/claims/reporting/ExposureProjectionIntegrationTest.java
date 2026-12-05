package com.example.claims.reporting;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.claims.events.ClaimEvent;
import com.example.claims.events.EventEnvelope;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Kafka -> projection -> HTTP, against real Postgres and Kafka containers. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ExposureProjectionIntegrationTest {

    private static final UUID TEAM = UUID.randomUUID();
    private static final UUID OFFICER = UUID.randomUUID();

    @Autowired KafkaTemplate<String, String> kafka;
    @Autowired MockMvc mvc;
    @Autowired JdbcClient jdbc;
    @Autowired JsonMapper json;

    private String send(UUID claimId, ClaimEvent payload) throws Exception {
        String message = json.writeValueAsString(EventEnvelope.of(claimId, OFFICER, Instant.now(), payload));
        kafka.send(EventEnvelope.TOPIC, claimId.toString(), message).get();
        return message;
    }

    private JsonNode exposureAsManager() throws Exception {
        String body = mvc.perform(get("/api/v1/dashboard/exposure")
                        .with(jwt().jwt(j -> j.claim("role", "MANAGER")).authorities(() -> "ROLE_MANAGER")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(body);
    }

    private String outstanding(String market) throws Exception {
        for (JsonNode row : exposureAsManager().get("byMarket")) {
            if (market.equals(row.get("marketCode").asString())) {
                return row.get("outstanding").asString() + "/" + row.get("openCount").asInt();
            }
        }
        return null;
    }

    @Test
    void exposureReflectsEventsPerMarketInLocalCurrency() throws Exception {
        UUID claim = UUID.randomUUID();
        send(claim, new ClaimEvent.ClaimSubmitted("CLM-HK-000900", "HK", "HKD", "MOTOR", new BigDecimal("3000.00"), TEAM, Instant.now()));
        send(claim, new ClaimEvent.ClaimStatusChanged("SUBMITTED", "UNDER_REVIEW", null));
        send(claim, new ClaimEvent.ClaimReserveChanged(new BigDecimal("2500.00"), null));

        await().atMost(Duration.ofSeconds(20)).untilAsserted(() ->
                assertThat(outstanding("HK")).isEqualTo("2500.00/1"));
    }

    @Test
    void redeliveredEventDoesNotChangeTotals() throws Exception {
        UUID claim = UUID.randomUUID();
        send(claim, new ClaimEvent.ClaimSubmitted("CLM-SG-000901", "SG", "SGD", "PROPERTY", new BigDecimal("5000.00"), TEAM, Instant.now()));
        send(claim, new ClaimEvent.ClaimStatusChanged("SUBMITTED", "UNDER_REVIEW", null));
        String firstReserve = send(claim, new ClaimEvent.ClaimReserveChanged(new BigDecimal("800.00"), null));
        send(claim, new ClaimEvent.ClaimReserveChanged(new BigDecimal("900.00"), new BigDecimal("800.00")));
        await().atMost(Duration.ofSeconds(20)).untilAsserted(() ->
                assertThat(outstanding("SG")).isEqualTo("900.00/1"));
        long processedBefore = jdbc.sql("select count(*) from processed_event").query(Long.class).single();

        // Redeliver the older reserve event (same eventId). A non-idempotent consumer would drop the reserve back to 800.
        kafka.send(EventEnvelope.TOPIC, claim.toString(), firstReserve).get();
        // Same key, so same partition: once this later marker is applied, the duplicate has certainly been consumed.
        send(claim, new ClaimEvent.ClaimAssigned(OFFICER, "Marker Officer"));
        await().atMost(Duration.ofSeconds(20)).untilAsserted(() ->
                assertThat(jdbc.sql("select officer_name from claim_summary where claim_id = ?").param(claim)
                        .query(String.class).list()).isEqualTo(List.of("Marker Officer")));

        assertThat(outstanding("SG")).isEqualTo("900.00/1");
        assertThat(jdbc.sql("select count(*) from processed_event").query(Long.class).single())
                .isEqualTo(processedBefore + 1);
    }
}
