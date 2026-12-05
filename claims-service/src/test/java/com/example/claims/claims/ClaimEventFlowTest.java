package com.example.claims.claims;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.claims.claims.domain.AppUser;
import com.example.claims.claims.repository.UserRepository;
import com.example.claims.claims.security.TokenService;
import com.example.claims.events.EventEnvelope;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.kafka.KafkaContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** An approval through the REST API must reach Kafka as a ClaimStatusChanged event. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ClaimEventFlowTest {

    /** Seeded: SG, UNDER_REVIEW, assigned to Priya, reserve set, version 1. */
    private static final String CLAIM_ID = "30000000-0000-0000-0000-000000000002";

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired TokenService tokens;
    @Autowired JsonMapper json;
    @Autowired KafkaContainer kafkaContainer;

    @Test
    void approvingAClaimPublishesStatusChangedWithApprovedKeyedByClaimId() throws Exception {
        AppUser priya = users.findByEmailIgnoreCase("priya.sg@example.com").orElseThrow();

        mvc.perform(post("/api/v1/claims/" + CLAIM_ID + "/approve")
                        .header("Authorization", "Bearer " + tokens.issue(priya).token())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"expectedVersion\":1}"))
                .andExpect(status().isOk());

        try (KafkaConsumer<String, String> consumer = new KafkaConsumer<>(Map.of(
                ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, kafkaContainer.getBootstrapServers(),
                ConsumerConfig.GROUP_ID_CONFIG, "test-" + UUID.randomUUID(),
                ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest",
                ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class,
                ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class))) {
            consumer.subscribe(List.of(EventEnvelope.TOPIC));
            ConsumerRecord<String, String>[] found = new ConsumerRecord[1];
            await().atMost(Duration.ofSeconds(30)).until(() -> {
                consumer.poll(Duration.ofMillis(500)).forEach(r -> {
                    if (isApproval(r)) {
                        found[0] = r;
                    }
                });
                return found[0] != null;
            });

            assertThat(found[0].key()).isEqualTo(CLAIM_ID);
            JsonNode envelope = json.readTree(found[0].value());
            assertThat(envelope.get("payload").get("fromStatus").asString()).isEqualTo("UNDER_REVIEW");
            assertThat(envelope.get("actorId").asString()).isEqualTo(priya.getId().toString());
        }
    }

    private boolean isApproval(ConsumerRecord<String, String> record) {
        JsonNode envelope = json.readTree(record.value());
        return CLAIM_ID.equals(envelope.get("claimId").asString())
                && "ClaimStatusChanged".equals(envelope.get("eventType").asString())
                && Optional.ofNullable(envelope.get("payload").get("toStatus")).map(JsonNode::asString).orElse("").equals("APPROVED");
    }
}
