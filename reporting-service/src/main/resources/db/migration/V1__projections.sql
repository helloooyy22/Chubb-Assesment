-- One row per claim, built only from events (never from claims-service tables).
CREATE TABLE claim_summary (
    claim_id         UUID           PRIMARY KEY,
    reference        VARCHAR(30)    NOT NULL,
    market_code      CHAR(2)        NOT NULL,
    currency         CHAR(3)        NOT NULL,
    team_id          UUID           NOT NULL,
    status           VARCHAR(20)    NOT NULL,
    officer_id       UUID,
    officer_name     VARCHAR(100),
    claimed_amount   NUMERIC(19, 2) NOT NULL,
    reserve_amount   NUMERIC(19, 2),
    created_at       TIMESTAMPTZ    NOT NULL,
    last_activity_at TIMESTAMPTZ    NOT NULL
);
CREATE INDEX idx_summary_market ON claim_summary (market_code, currency, status);
CREATE INDEX idx_summary_officer ON claim_summary (officer_id);

-- Idempotency ledger: written in the same transaction as the projection update (decision D5).
CREATE TABLE processed_event (
    event_id     UUID        PRIMARY KEY,
    processed_at TIMESTAMPTZ NOT NULL
);

-- Officers known to reporting, so the workload view can list officers with no open claims.
-- Reference data (seeded below) plus officers learnt from ClaimAssigned events. Not touched by replay.
CREATE TABLE officer (
    officer_id  UUID         PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    team_id     UUID         NOT NULL,
    market_code CHAR(2)      NOT NULL
);
