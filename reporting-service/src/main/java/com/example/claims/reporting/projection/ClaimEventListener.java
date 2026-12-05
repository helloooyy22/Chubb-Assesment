package com.example.claims.reporting.projection;

import com.example.claims.events.EventEnvelope;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/** Offsets are committed by the container after this method returns, i.e. after the handler's transaction commits. */
@Component
class ClaimEventListener {

    private final ClaimEventHandler handler;

    ClaimEventListener(ClaimEventHandler handler) {
        this.handler = handler;
    }

    @KafkaListener(topics = EventEnvelope.TOPIC)
    void onMessage(String message) {
        handler.handle(message);
    }
}
