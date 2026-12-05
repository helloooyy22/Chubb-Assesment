# Architecture

## Overview

```mermaid
flowchart LR
  subgraph Browser
    UI["Angular app<br/>claimant/ · staff/ · login/"]
  end
  subgraph claims["claims-service :8081"]
    API["REST API<br/>auth · claims · policies"]
    AGG["Claim aggregate<br/>one rule table → guards + allowedActions"]
    PUB["AFTER_COMMIT publisher"]
  end
  subgraph reporting["reporting-service :8082"]
    CON["Idempotent consumer<br/>processed_event"]
    DASH["Dashboard API<br/>exposure · workload"]
  end
  PG1[("claimsdb")]
  PG2[("reportingdb")]
  K{{"Kafka<br/>claims.claim-events<br/>3 partitions, key = claimId"}}

  UI -- "/api/v1/** (JWT)" --> API
  UI -- "/api/v1/dashboard/** (JWT)" --> DASH
  API --> AGG --> PG1
  AGG -. "Spring event in tx" .-> PUB --> K
  K --> CON --> PG2
  DASH --> PG2
```

| Component | Responsibility | Store |
|---|---|---|
| **claims-service** | System of record. Mock login (issues HS256 JWTs), policies, the claim lifecycle, visibility rules, optimistic locking. Publishes domain events. | `claimsdb`: users, policies, claims, history, info requests, reference sequence |
| **reporting-service** | Read models for managers and officers: outstanding exposure per market and currency, officer workload. Consumes events only and never calls claims-service. | `reportingdb`: claim_summary, processed_event, officer |
| **event-contracts** | Shared Java records: event envelope plus five payloads (`ClaimSubmitted`, `ClaimAssigned`, `ClaimStatusChanged`, `ClaimReserveChanged`, `ClaimSettled`). | — |
| **frontend** | One Angular app with lazy `claimant/` and `staff/` areas, role guards, and an auth interceptor. Every component has its own folder with `.ts`, `.html`, `.scss` and `.spec.ts`. | — |

## Request and event flow (example: approve)

1. The UI posts `POST /claims/{id}/approve` with `expectedVersion`.
2. claims-service checks visibility (404 if the caller can't see the claim), the version (409 if stale), and the rule table (409 if the action isn't allowed in this status, 422 if no reserve is set).
3. The aggregate changes status and writes a history row. The service compares the claim before and after the command and raises `ClaimStatusChanged` as a Spring event inside the transaction.
4. After commit, the publisher sends the event to `claims.claim-events`, keyed by claim id so one claim's events stay in order.
5. reporting-service inserts the `eventId` into `processed_event` (`ON CONFLICT DO NOTHING`). A redelivered event is skipped. A new event updates `claim_summary` in the same transaction.
6. The dashboard reads aggregate SQL over `claim_summary`. It is typically up to date within a second or two (eventually consistent, and the UI says so).

## Key decisions

The full list is in [SPEC.md §4](SPEC.md#4-key-decisions). The ones that shape the code:

| Decision | Why | Trade-off accepted |
|---|---|---|
| Two services split by write side vs read side, with Kafka between them | The write side is rule-heavy and transactional. The read side is aggregation-heavy and can lag. This gives Kafka a real job without inventing services. | Two deployables for a small domain. |
| REST for commands, Kafka for events | A user needs a synchronous yes or no (validation, new status). Projections can be eventually consistent. | The dashboard lags slightly behind the queue. |
| Publish after commit, not a transactional outbox | Correct for the happy path and quick to build. | If Kafka is down at commit time, that event is lost (the dual-write gap). The outbox is the next step (see below). |
| Idempotent consumer keyed by `eventId` | Kafka delivers at least once. A duplicate must not double-count exposure. | One extra insert per event. |
| Replay mode (`--reporting.replay=true`) | Shows that the read models can be rebuilt from the event log. This was verified: the dashboards are identical after a replay. | Replay truncates the projections while it runs. |
| One rule table drives both enforcement and `allowedActions` | The UI's buttons can't drift from what the server enforces. A test checks all 6 statuses × 7 actions × 6 actors. | — |
| Money as `BigDecimal` with its currency, sent as 2-decimal strings | No float rounding. Exposure is grouped by market and currency and never summed across currencies. | The UI formats strings and doesn't do money arithmetic (the server validates `claimed ≤ sum insured`). |
| Return 404, not 403, for claims the caller can't see | Doesn't reveal whether a claim exists in another market. | — |
| One Postgres container with a database per service | Each service owns its schema, and data survives restarts. | Not an HA setup. |

## Security model

- `POST /api/v1/auth/login` checks a seeded user's bcrypt password and returns a JWT with `sub`, `role`, `name`, `email` and, for officers, `teamId` and `marketCode`. Both services validate it with a shared HMAC secret (`APP_JWT_SECRET`).
- Role checks happen per endpoint, and visibility per query:
  - claimants see only their own claims
  - officers see only their market
  - managers see everything
- The Angular guards only shape navigation. The server is the authority.

## What was cut (and what comes next)

| Cut | Next step |
|---|---|
| Transactional outbox | Write events to an `outbox` table in the same transaction, and have a relay publish them and mark them sent. This closes the dual-write gap. |
| Push updates to the claimant | The claim page polls every 15 s, and pauses while the user is typing a reply. SSE would replace polling. |
| Real identity provider | Swap the mock login for OIDC. Roles already come from token claims, so the resource-server side barely changes. |
| Attachments | Store files in object storage and keep a list of references on the claim. |
| FX-consolidated group exposure | Money already carries its currency. Needs an FX source and a rule for which date's rate to use. |
| Officer list endpoint | Managers pick an officer from the reporting workload list for now. |
| Server-side sorting beyond `createdAt` | The queue's age sort reorders only the current page. |
