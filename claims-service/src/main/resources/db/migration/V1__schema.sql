CREATE TABLE market (
    code     CHAR(2)      PRIMARY KEY,
    name     VARCHAR(60)  NOT NULL,
    currency CHAR(3)      NOT NULL
);

CREATE TABLE team (
    id          UUID        PRIMARY KEY,
    name        VARCHAR(60) NOT NULL,
    market_code CHAR(2)     NOT NULL REFERENCES market (code)
);

CREATE TABLE app_user (
    id            UUID         PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(200) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    role          VARCHAR(20)  NOT NULL CHECK (role IN ('CLAIMANT', 'OFFICER', 'MANAGER')),
    team_id       UUID         REFERENCES team (id),
    market_code   CHAR(2)      REFERENCES market (code)
);

CREATE TABLE policy (
    policy_number VARCHAR(30)    PRIMARY KEY,
    holder_id     UUID           NOT NULL REFERENCES app_user (id),
    market_code   CHAR(2)        NOT NULL REFERENCES market (code),
    product_type  VARCHAR(20)    NOT NULL CHECK (product_type IN ('MOTOR', 'PROPERTY')),
    currency      CHAR(3)        NOT NULL,
    sum_insured   NUMERIC(19, 2) NOT NULL,
    valid_from    DATE           NOT NULL,
    valid_to      DATE           NOT NULL
);
CREATE INDEX idx_policy_holder ON policy (holder_id);

CREATE SEQUENCE claim_reference_seq START WITH 1;

CREATE TABLE claim (
    id                  UUID           PRIMARY KEY,
    reference           VARCHAR(30)    NOT NULL UNIQUE,
    policy_number       VARCHAR(30)    NOT NULL REFERENCES policy (policy_number),
    claimant_id         UUID           NOT NULL REFERENCES app_user (id),
    market_code         CHAR(2)        NOT NULL REFERENCES market (code),
    currency            CHAR(3)        NOT NULL,
    type                VARCHAR(20)    NOT NULL CHECK (type IN ('MOTOR', 'PROPERTY')),
    incident_date       DATE           NOT NULL,
    incident_location   VARCHAR(200)   NOT NULL,
    description         VARCHAR(2000)  NOT NULL,
    claimed_amount      NUMERIC(19, 2) NOT NULL,
    reserve_amount      NUMERIC(19, 2),
    settled_amount      NUMERIC(19, 2),
    rejection_reason    VARCHAR(500),
    status              VARCHAR(20)    NOT NULL
        CHECK (status IN ('SUBMITTED', 'UNDER_REVIEW', 'AWAITING_INFO', 'APPROVED', 'SETTLED', 'REJECTED')),
    assigned_officer_id UUID           REFERENCES app_user (id),
    team_id             UUID           NOT NULL REFERENCES team (id),
    created_at          TIMESTAMPTZ    NOT NULL,
    last_activity_at    TIMESTAMPTZ    NOT NULL,
    version             BIGINT         NOT NULL DEFAULT 0
);
CREATE INDEX idx_claim_team_status ON claim (team_id, status);
CREATE INDEX idx_claim_claimant ON claim (claimant_id);
CREATE INDEX idx_claim_officer ON claim (assigned_officer_id);

CREATE TABLE info_request (
    id           UUID          PRIMARY KEY,
    claim_id     UUID          NOT NULL REFERENCES claim (id),
    requested_by UUID          NOT NULL REFERENCES app_user (id),
    question     VARCHAR(1000) NOT NULL,
    requested_at TIMESTAMPTZ   NOT NULL,
    response     VARCHAR(1000),
    responded_at TIMESTAMPTZ
);
CREATE INDEX idx_info_request_claim ON info_request (claim_id);

CREATE TABLE claim_note (
    id         UUID          PRIMARY KEY,
    claim_id   UUID          NOT NULL REFERENCES claim (id),
    author_id  UUID          NOT NULL REFERENCES app_user (id),
    body       VARCHAR(2000) NOT NULL,
    internal   BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ   NOT NULL
);

CREATE TABLE claim_history (
    id          UUID         PRIMARY KEY,
    claim_id    UUID         NOT NULL REFERENCES claim (id),
    from_status VARCHAR(20),
    to_status   VARCHAR(20)  NOT NULL,
    actor_id    UUID         NOT NULL REFERENCES app_user (id),
    reason      VARCHAR(500),
    at          TIMESTAMPTZ  NOT NULL
);
CREATE INDEX idx_claim_history_claim ON claim_history (claim_id, at);
