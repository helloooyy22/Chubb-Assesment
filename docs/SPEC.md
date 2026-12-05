# Claims Platform — Spec (v1, assessment scope)

**Context:** Chubb APAC Fullstack take-home · **Budget:** 2–3 h target, 5 h hard cap
**Stack:** Angular + Angular Material · Java 25 / Spring Boot 4 (Maven) · Kafka · PostgreSQL 16
**Status:** Draft for review · 2026-12-04

---

## 1. Problem Statement

Chubb APAC handles motor and property claims in six markets, but the process runs on phone, email, shared inboxes and spreadsheets. **Claimants** have no way to see where their claim is. **Claims officers** have no single view of their work. **Managers** have no live picture of outstanding claims or liability exposure. As a result, claimants chase updates, work gets dropped between inboxes, and nobody can see reserve exposure until it is too late to act.

## 2. Goals

What the assessment build has to show:

1. **A claim can go from start to finish through the API.** A claimant submits a claim → an officer picks it up → asks for more information → the claimant responds → the officer approves and settles it, or rejects it. Every step is a REST call, and every step is visible to both parties.
2. **REST and Kafka each have a clear job.** User commands use REST, which answers straight away. State changes are published to Kafka, and a second service consumes them. Every decision about which one to use can be defended in the walkthrough.
3. **Officers and managers can see workload and exposure.** The reporting service shows queue size per officer, claim ageing, and outstanding reserve per market and currency.
4. **One Angular app serves both roles.** A claimant and an officer can each log in and complete their main task.
5. **The work is easy to run and easy to review.** `docker compose up` (Kafka + Postgres) plus two `mvn spring-boot:run` commands and `ng serve` start everything. The commit history is meaningful, and the AI journal is kept as the work happens.

## 3. Non-Goals

| Non-goal | Why it's out |
|---|---|
| Real identity provider, password reset, sign-up | Mock JWT login shows role separation at a fraction of the cost. |
| Policy administration and coverage validation | Policies are seeded reference data. The rules for checking coverage are a separate domain. |
| Payments and settlement disbursement | "Settled" is a status change plus a settled amount. No money is actually moved. |
| Document and photo upload storage | Needs blob storage and virus scanning. Claimants can add text info now; attachments are P2. |
| Currency conversion and consolidated group exposure | Exposure is reported per market in local currency (decision below). Converting needs an FX source and a rate policy. |
| Production database setup (high availability, backups, tuning), multi-tenancy | One local Postgres container is enough for the demo. |
| Fraud scoring, automated triage, SLA escalation workflows | Valuable, but each is a feature in its own right. |

## 4. Key Decisions

| # | Decision | Rationale | Alternative rejected |
|---|---|---|---|
| D1 | **2 services:** `claims-service` (system of record) + `reporting-service` (read models) | The write side is transactional and rule-heavy. The read side is aggregation-heavy and can lag slightly behind. Splitting them gives Kafka a real job. | A modular monolith hides the async boundary. 3+ services blow the time budget. |
| D2 | **REST for commands and claimant/officer queries; Kafka for domain events** | Users need a synchronous answer to their action (validation errors, new status). Exposure and workload projections can accept eventual consistency. | Kafka for commands: the UI would need request/reply over Kafka for no benefit. |
| D3 | **One topic `claims.claim-events`, key = `claimId`** | Partitioning by claim keeps one claim's events in order. One topic is enough at this scale. | One topic per event type loses ordering across types for a claim. |
| D4 | **Publish after commit (`@TransactionalEventListener(AFTER_COMMIT)`)** for P0; transactional outbox in P1 | Fastest correct-enough option. The dual-write gap (commit succeeds, publish fails) is named and explained in the walkthrough. | Outbox in P0 costs about 45 minutes. It's a good talking point, but not the core flow. |
| D5 | **Reporting consumer is idempotent by `eventId`** (a `processed_event` table, written in the same transaction as the projection update). It resumes from committed offsets; resetting the consumer group rebuilds the projections from scratch | Kafka delivers at least once, so duplicates must not double-count. Projections persist in Postgres, so a normal restart picks up where it left off. A reset-and-replay shows that the event log can rebuild read models, which is a good demo moment. | Without idempotency, a redelivered event inflates exposure totals. |
| D6 | **Backend owns the API contract (code-first, springdoc OpenAPI)** | One owner, generated docs, Swagger UI for demoing the staff side even without the UI. Angular uses hand-written TS models in P0 and generated clients in P1. | Contract-first YAML is slower to iterate on in a sprint. |
| D7 | **Mock auth:** seeded users, `POST /auth/login` issues a signed JWT with `role` and `userId` claims; Spring Security checks roles; Angular uses route guards and an interceptor | Real role enforcement on the server, and cheap to build. | A role switcher with no server check can't be defended. Keycloak costs too much time. |
| D8 | **Money = `BigDecimal` amount + ISO-4217 currency, fixed by the claim's market** | Local currencies differ across the six markets. Exposure is grouped by (market, currency) and never summed across currencies. | Converting to USD needs FX rates and a policy for which date's rate to use. |
| D9 | **Single Angular app, lazy-loaded `claimant/` and `staff/` feature areas, standalone components** | Clean role separation, shared core (auth, HTTP, models), and one build. | Two apps or micro-frontends are overkill. |
| D10 | **Claimant sees status changes by polling (P0)**; SSE push in P1 | Polling every 15 s on the claim detail page is simple and good enough for a demo. | WebSocket/SSE adds infrastructure and CORS/auth work early. |
| D11 | **PostgreSQL 16: one container, a separate database per service (`claimsdb`, `reportingdb`), schema managed by Flyway** | Data survives restarts, so the claims data and the Kafka log stay in step. Each service owns its schema, and no service reads another's tables. Flyway gives versioned, reviewable migrations. Testcontainers runs the same engine in tests. | H2: no persistence across restarts, and its SQL dialect hides Postgres-specific bugs. One shared database: couples the two services through the schema. |

## 5. Domain Model

```
Market (code, name, currency)          — seeded: SG/SGD, HK/HKD, AU/AUD, MY/MYR, TH/THB, ID/IDR (confirm list)
User (id, name, email, role: CLAIMANT|OFFICER|MANAGER, teamId?)
Team (id, name, marketCode)            — one team per market for v1
Policy (policyNumber, holderUserId, marketCode, productType: MOTOR|PROPERTY, sumInsured, validFrom/To)  — seeded

Claim
  id, reference (e.g. CLM-SG-000123), policyNumber, claimantId, marketCode, currency
  type: MOTOR|PROPERTY, incidentDate, incidentLocation, description
  claimedAmount, reserveAmount?, settledAmount?
  status, assignedOfficerId?, teamId
  createdAt, updatedAt, lastActivityAt, version (optimistic lock)

InfoRequest (id, claimId, requestedBy, question, requestedAt, response?, respondedAt?)
ClaimNote   (id, claimId, authorId, body, internal: boolean, createdAt)
ClaimHistory(id, claimId, fromStatus, toStatus, actorId, reason?, at)   — audit trail, shown on timeline
```

### Claim lifecycle

```
            submit
  (none) ─────────► SUBMITTED
                       │ assign (officer self-assigns or manager assigns)
                       ▼
                  UNDER_REVIEW ◄──────────────┐
                   │   │    │                 │ claimant responds
   request info    │   │    └──► AWAITING_INFO┘
                   │   │ approve (requires reserveAmount)
                   │   ▼
                   │  APPROVED ──settle(settledAmount)──► SETTLED
                   │
                   └──reject(reason)──► REJECTED
```

**Rules:**
- Only the assigned officer can move a claim out of `UNDER_REVIEW`.
- A reserve has to be set before approval. The reserve can be changed while the claim is in `UNDER_REVIEW` or `APPROVED`.
- `SETTLED` and `REJECTED` are final states.
- If a transition isn't allowed, the API returns `409 Conflict` with a problem+json body.
- A version mismatch returns `409`.
- **Outstanding exposure** = sum of `reserveAmount` for claims in `UNDER_REVIEW`, `AWAITING_INFO` or `APPROVED`. If a claim has no reserve yet, `claimedAmount` is used as the initial reserve, so exposure is never understated.

## 6. Service Responsibilities

### claims-service (port 8081, Postgres `claimsdb`)
- Owns Users/auth, Policies, Claims, InfoRequests, Notes, History.
- Applies the lifecycle rules and access rules: a claimant sees only their own claims; an officer sees claims for their team.
- Publishes domain events after commit.

### reporting-service (port 8082, Postgres `reportingdb`)
- Consumes `claims.claim-events` (consumer group `reporting-service`). It resumes from committed offsets; a reset command or profile replays from the earliest offset.
- Keeps these projections:
  - `ClaimSummary`: one row per claim, holding the latest status, officer, market, reserve and timestamps.
  - `ExposureByMarket`, which is derived from `ClaimSummary`.
- Serves the dashboard and workload REST endpoints. It checks the same JWT, using a shared HMAC secret from config.

### Infrastructure (Docker Compose)
- **Kafka:** KRaft single node, plus an optional Kafka UI container for the demo.
- **PostgreSQL 16:** one container. An init script creates `claimsdb` and `reportingdb`, each with its own user. Compose healthchecks hold the services back until Postgres and Kafka are ready.

## 7. API Contract (summary)

All endpoints sit under `/api/v1`. Errors use RFC 7807 problem+json. Lists are paginated with `page`/`size`.

**claims-service**

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/auth/login` | public | Returns a JWT for a seeded user |
| GET | `/me/policies` | CLAIMANT | Lists the claimant's own policies (used to pick one when filing) |
| POST | `/claims` | CLAIMANT | Reports an incident and returns 201 + claim |
| GET | `/claims` | any | Claimant: own claims. Officer: team claims. Filters: `status`, `assignedTo=me\|unassigned`, `market` |
| GET | `/claims/{id}` | owner / team | Claim detail plus timeline, info requests, and notes (internal notes hidden from claimants) |
| POST | `/claims/{id}/assign` | OFFICER/MANAGER | Assigns to self, or a manager picks an officer |
| PUT | `/claims/{id}/reserve` | OFFICER | Sets or changes the reserve |
| POST | `/claims/{id}/info-requests` | OFFICER | Asks the claimant a question → `AWAITING_INFO` |
| POST | `/claims/{id}/info-requests/{rid}/response` | CLAIMANT | Answers the question → `UNDER_REVIEW` |
| POST | `/claims/{id}/approve` | OFFICER | → `APPROVED` |
| POST | `/claims/{id}/settle` | OFFICER | → `SETTLED` with `settledAmount` |
| POST | `/claims/{id}/reject` | OFFICER | → `REJECTED` with `reason` |
| POST | `/claims/{id}/notes` | OFFICER | Adds an internal note *(P1)* |

**reporting-service**

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/dashboard/exposure` | OFFICER/MANAGER | Outstanding reserve and claim count by (market, currency) and by status |
| GET | `/dashboard/workload` | OFFICER/MANAGER | Per officer in the team: open count, awaiting-info count, oldest open age, count of claims idle for more than 48 h |
| GET | `/dashboard/ageing` | MANAGER | Open claims in age buckets: 0–2 d, 3–7 d, 8–30 d, 30+ d *(P1)* |

## 8. Events

Envelope (JSON, `schemaVersion` for evolution):

```json
{ "eventId": "uuid", "eventType": "ClaimStatusChanged", "schemaVersion": 1,
  "occurredAt": "ISO-8601", "claimId": "…", "actorId": "…",
  "payload": { … } }
```

| Event | Emitted when | Payload (key fields) |
|---|---|---|
| `ClaimSubmitted` | A claim is created | reference, market, currency, type, claimedAmount, teamId |
| `ClaimAssigned` | The officer changes | officerId |
| `ClaimReserveChanged` | The reserve is set or changed | reserveAmount, previousReserve |
| `ClaimStatusChanged` | Any lifecycle transition | fromStatus, toStatus, reason? |
| `ClaimSettled` | A claim is settled | settledAmount |

Consumers ignore event types they don't know about, and they skip any `eventId` they have already processed.

## 9. Frontend

- **Shell:** login page → redirect by role. The top bar shows the user, role and a logout button.
- **Core:** `AuthService` (JWT kept in memory + `sessionStorage`), HTTP interceptor (bearer token, maps 401 → login), `roleGuard`, API services per backend, shared models.
- **Claimant area (`/claimant`)**
  - P0 **My claims** list (reference, status badge, last update).
  - P0 **Report incident** form (pick policy, type, date, location, description, claimed amount) with validation that matches the backend.
  - P0 **Claim detail**: status timeline, and open info requests with a reply box. Polls every 15 s.
- **Staff area (`/staff`)**
  - P0 **Work queue**: tabs for *My claims* / *Unassigned in team*, sortable by age. Status and market filters.
  - P0 **Claim detail**: claim facts, timeline, and action buttons for the transitions allowed from the current state (assign, set reserve, request info, approve, settle, reject).
  - P1 **Team dashboard**: exposure by market tiles, workload table, idle-claim flags (from reporting-service).

## 10. User Stories

**Claimant**
1. As a policyholder, I want to report a motor or property incident against my policy online, so that I don't have to phone or email.
2. As a claimant, I want to see my claim's current status and history, so that I know what is happening without chasing anyone.
3. As a claimant, I want to see and answer questions from my claims officer, so that my claim isn't held up.
4. As a claimant, I want to see the final decision (settled amount or rejection reason), so that I know the outcome.
5. *Edge:* As a claimant, I can't see other people's claims, and I can't file against a policy I don't hold or one that has expired.

**Claims officer**
6. As a claims officer, I want a queue of unassigned claims for my team, so that I can pick up new work.
7. As a claims officer, I want to see my own open claims sorted by age, with idle ones flagged, so that nothing goes stale.
8. As a claims officer, I want to set a reserve and progress a claim to approval, settlement or rejection, so that I can resolve it.
9. As a claims officer, I want to request more information from the claimant, so that I can assess the claim properly.
10. *Edge:* As a claims officer, I get a clear error if I try an action that isn't allowed from the current state, or on a claim someone else changed at the same moment.

**Claims manager**
11. As a claims manager, I want outstanding exposure by market, so that I know our liability position.
12. As a claims manager, I want each officer's open workload, so that I can rebalance assignments.

## 11. Requirements

### P0 — Must have
| ID | Requirement | Acceptance criteria |
|---|---|---|
| R1 | Mock login with three roles | Given a seeded user, when they log in, they get a JWT. Calls without a token → 401. Calls with the wrong role → 403. |
| R2 | Submit claim | Valid input → 201, status `SUBMITTED`, reference generated, market and currency taken from the policy. Policy not owned, expired, or not matching the type → 400/422. `ClaimSubmitted` is published. |
| R3 | List and view claims, with scoping | A claimant sees only their own claims. An officer sees only their team's. Detail includes the timeline. Internal notes are never returned to claimants. |
| R4 | Lifecycle transitions | Every transition in §5 works. Disallowed transitions → 409. Approval without a reserve → 422. Stale version → 409. Every transition writes `ClaimHistory` and publishes `ClaimStatusChanged`. |
| R5 | Info request round-trip | An officer request → `AWAITING_INFO`, visible to the claimant. The claimant's response → `UNDER_REVIEW`, visible to the officer. |
| R6 | Reserve management | An officer can set or change the reserve in allowed states. `ClaimReserveChanged` is published. |
| R7 | Reporting projections | After a claim event, `/dashboard/exposure` reflects it within about 2 s. Processing the same event twice doesn't double-count. Totals survive a restart, and a consumer-group reset rebuilds identical totals. |
| R8 | Workload endpoint | Returns open, awaiting-info, oldest age, and idle (>48 h since `lastActivityAt`) counts per officer for the caller's team. |
| R9 | Angular thin slice | A claimant can log in, submit, view, and answer an info request. An officer can log in, take a claim from the queue, and approve/settle or reject it. |
| R10 | Run locally | README gives exact steps. `docker compose up` starts Kafka and Postgres. Flyway migrations and seed data run when each service starts. Seed data covers all 6 markets, 1 claimant with several policies, 2 officers per market for at least 2 markets, and 1 manager. |
| R11 | Tests on the core | Unit tests for the lifecycle state machine (every allowed and disallowed transition). One `@SpringBootTest` with Testcontainers (Postgres + Kafka) for the event flow into reporting. |
| R12 | Deliverables | Meaningful commits, `AI_JOURNAL.md` updated as the work happens, a short `docs/ARCHITECTURE.md` with a diagram and these decisions. |

### P1 — Nice to have
- Team dashboard UI (exposure tiles, workload table).
- Transactional outbox, replacing publish-after-commit (D4).
- SSE push of claim updates to the claimant UI.
- Internal notes UI. Manager can reassign a claim.
- OpenAPI-generated Angular client.
- Ageing buckets endpoint. Kafka UI container in compose.
- Notifications consumer (logs "email sent" when an info request or decision event arrives). This shows a second consumer group.

### P2 — Future (design so they can be added later)
- Attachments (photos, documents) via object storage. Claims keep an attachment list.
- Production Postgres setup: managed service, read replicas for reporting, backups.
- Real IdP (OIDC) replacing mock JWT. Claims-based roles are already in place.
- FX-converted group exposure. Money is already stored with its currency.
- Schema registry and Avro. The envelope already carries `schemaVersion`.
- SLA policies per market, auto-routing and triage, fraud signals.

## 12. Success Criteria (for the assessment)

There are no product metrics here, so success is judged on the build:
- **Demo:** all three personas' main flows run live without dropping to the DB or console. *Target: 100% of P0 stories.*
- **Correctness:** state machine tests cover every transition pair. The event-flow integration test passes. Rerunning or replaying events leaves exposure totals unchanged.
- **Explainability:** every row in §4 has an answer to "why not X?" ready for the Q&A.
- **Time:** P0 done within 4 h, leaving buffer before the 5 h cap. Any P1 work is time-boxed.

## 13. Phasing (within the 5 h cap)

| Phase | Time-box | Scope |
|---|---|---|
| 0 | 25 min | Repo skeleton, docker-compose (Kafka + Postgres with healthchecks), two Spring Boot apps with Flyway baseline, Angular app, AI journal started |
| 1 | 75 min | claims-service: model, seed data, auth, lifecycle + tests, REST endpoints (R1–R6) |
| 2 | 40 min | Event publishing + reporting-service projections, workload/exposure endpoints, integration test (R7, R8, R11) |
| 3 | 60 min | Angular thin slice for both roles (R9) |
| 4 | 20 min | README, architecture doc, journal tidy-up, final commits (R10, R12) |
| Buffer | ≤ 80 min | Fixes first, then P1 in this order: dashboard UI → outbox → SSE |

If time runs short, cut from the end: dashboard UI is already P1. Next, trim the staff UI to queue + approve/reject, and use Swagger for the rest. **Never cut** the lifecycle tests or the event flow.

## 14. Risks

- **Docker is required for Postgres and Kafka.** If a service starts before they're ready, it fails. Mitigation: README lists the prerequisites, and compose healthchecks plus `depends_on: condition: service_healthy` order the startup.
- **Wiping one database but not the other.** If someone drops only `claimsdb`, reporting keeps totals for claims that no longer exist. Mitigation: `docker compose down -v` resets everything together, and the README says so.
- **Dual-write gap with publish-after-commit (D4).** It's documented, and the outbox is the P1 fix.
- **Shared JWT secret across services** is fine for a demo. In production you'd use an IdP with JWKS.

## 15. Resolved Assumptions

All earlier open questions are settled. The build plan is in [PLAN.md](PLAN.md).

| Topic | Decision |
|---|---|
| Markets | SG, HK, AU, MY, TH, ID (seed data only; easy to change) |
| Exposure for unreserved claims | Counts the claimed amount as the initial reserve, so exposure is never understated |
| Manager | A separate `MANAGER` role, not an officer flag |
| Withdrawal | Not supported in v1; no `WITHDRAWN` state |
| Versions and build | Java 25 (LTS, the JDK already installed), Spring Boot 4.x, Maven via the wrapper (parent POM + modules), current Angular LTS with Angular Material |
| Local run | Docker Compose runs Kafka + Postgres only; services via `mvn spring-boot:run`, frontend via `ng serve` |
| Demo machine | Docker Desktop is available |
