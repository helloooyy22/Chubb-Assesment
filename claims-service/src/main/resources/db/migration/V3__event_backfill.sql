-- Claims that existed before event publishing (the seed data) get one snapshot of events at startup.
-- A row here means "this claim's current state has been published".
CREATE TABLE event_backfill (
    claim_id     UUID        PRIMARY KEY REFERENCES claim (id),
    published_at TIMESTAMPTZ NOT NULL
);
