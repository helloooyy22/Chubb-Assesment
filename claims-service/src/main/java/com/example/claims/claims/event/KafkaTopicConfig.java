package com.example.claims.claims.event;

import com.example.claims.events.EventEnvelope;
import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

@Configuration
class KafkaTopicConfig {

    /** Three partitions: one claim's events share a partition (key = claimId), different claims spread out. */
    @Bean
    NewTopic claimEventsTopic() {
        return TopicBuilder.name(EventEnvelope.TOPIC).partitions(3).replicas(1).build();
    }
}
