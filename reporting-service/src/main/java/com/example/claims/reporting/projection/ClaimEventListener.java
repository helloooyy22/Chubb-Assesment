package com.example.claims.reporting.projection;

import com.example.claims.events.EventEnvelope;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import org.apache.kafka.common.TopicPartition;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.listener.ConsumerSeekAware;
import org.springframework.stereotype.Component;

/**
 * Offsets are committed by the container after onMessage returns, i.e. after the handler's transaction commits.
 * With {@code --reporting.replay=true} the projections are emptied and every partition is re-read from the
 * beginning, proving the event log can rebuild the read model (decision D5).
 */
@Component
class ClaimEventListener implements ConsumerSeekAware {

    private static final Logger log = LoggerFactory.getLogger(ClaimEventListener.class);

    private final ClaimEventHandler handler;
    private final JdbcClient jdbc;
    private final boolean replay;
    private final AtomicBoolean replayed = new AtomicBoolean();

    ClaimEventListener(ClaimEventHandler handler, JdbcClient jdbc, @Value("${reporting.replay:false}") boolean replay) {
        this.handler = handler;
        this.jdbc = jdbc;
        this.replay = replay;
    }

    @KafkaListener(topics = EventEnvelope.TOPIC)
    void onMessage(String message) {
        handler.handle(message);
    }

    @Override
    public void onPartitionsAssigned(Map<TopicPartition, Long> assignments, ConsumerSeekCallback callback) {
        if (replay && replayed.compareAndSet(false, true)) {
            log.warn("Replay mode: clearing projections and seeking {} partitions to the beginning", assignments.size());
            // officer is reference data and is kept; claim_summary and processed_event are fully rebuilt
            jdbc.sql("truncate table claim_summary, processed_event").update();
            callback.seekToBeginning(assignments.keySet());
        }
    }
}
