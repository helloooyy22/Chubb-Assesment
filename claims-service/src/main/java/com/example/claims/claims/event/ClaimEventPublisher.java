package com.example.claims.claims.event;

import com.example.claims.events.ClaimEvent;
import com.example.claims.events.EventEnvelope;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import tools.jackson.databind.json.JsonMapper;

/**
 * Publish-after-commit (decision D4). The service raises {@link Raised} inside its transaction; Kafka only
 * hears about it once the database commit has succeeded. Known gap: if the send fails after the commit, the
 * event is lost (logged at ERROR with its eventId). The transactional outbox is the planned fix.
 */
@Component
public class ClaimEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(ClaimEventPublisher.class);

    /** Spring application event wrapping an envelope to publish. */
    public record Raised(EventEnvelope<ClaimEvent> envelope) {
    }

    private final ApplicationEventPublisher events;
    private final KafkaTemplate<String, String> kafka;
    private final JsonMapper json;

    ClaimEventPublisher(ApplicationEventPublisher events, KafkaTemplate<String, String> kafka, JsonMapper json) {
        this.events = events;
        this.kafka = kafka;
        this.json = json;
    }

    /** Called inside the claim transaction. */
    public void raise(EventEnvelope<ClaimEvent> envelope) {
        events.publishEvent(new Raised(envelope));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void send(Raised raised) {
        EventEnvelope<ClaimEvent> envelope = raised.envelope();
        try {
            String payload = json.writeValueAsString(envelope);
            kafka.send(EventEnvelope.TOPIC, envelope.claimId().toString(), payload).whenComplete((result, error) -> {
                if (error != null) {
                    log.error("Failed to publish event {} ({}) for claim {}", envelope.eventId(), envelope.eventType(),
                            envelope.claimId(), error);
                }
            });
        } catch (RuntimeException e) {
            log.error("Failed to publish event {} ({}) for claim {}", envelope.eventId(), envelope.eventType(),
                    envelope.claimId(), e);
        }
    }
}
