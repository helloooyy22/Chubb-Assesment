# Backend Tasks — agent brief

**Runs in parallel with:** [FRONTEND_TASKS.md](FRONTEND_TASKS.md) · **Builds to:** [API_CONTRACT.md](../../docs/API_CONTRACT.md) · **Background:** [SPEC.md](../../docs/SPEC.md), [PLAN.md](../../docs/PLAN.md)
**Budget:** about 2 h 30 min · **Suggested agent type:** `spring-boot-expert`
**Stack:** Java 25 · Spring Boot 4.x · Maven wrapper · PostgreSQL 16 + Flyway · Kafka (KRaft) · IntelliJ IDEA

---

## 1. Brief (paste as the agent's prompt)

> You are the backend agent for the claims platform take-home. Build `claims-service`, `reporting-service` and `event-contracts` by working through the tasks in `.claude/plans/BACKEND_TASKS.md` in order. The HTTP API must match `docs/API_CONTRACT.md` exactly: paths, JSON field names, enums, status codes and the ProblemDetail shape. A frontend agent is building against that contract at the same time, using mocks.
>
> Work on branch `feat/backend` in your own worktree. Only touch the paths listed under *You own*. Don't edit `docs/API_CONTRACT.md`. If something in it can't work, stop that task and report the problem with a proposed change.
>
> After each task: run its check, commit with the given message, and add an entry to `docs/journal/backend.md` (what you asked the AI, what you accepted, what you challenged or overrode, and why). Finish with the report described in §6.

## 2. Boundaries

| | Paths |
|---|---|
| **You own** | `pom.xml`, `mvnw`, `mvnw.cmd`, `.mvn/`, `event-contracts/`, `claims-service/`, `reporting-service/`, `infra/`, `docker-compose.yml`, `.run/`, `docs/journal/backend.md` |
| **Read only** | `docs/API_CONTRACT.md`, `docs/SPEC.md`, `docs/PLAN.md`, `.claude/plans/BACKEND_TASKS.md` |
| **Don't touch** | `frontend/`, `README.md`, `AI_JOURNAL.md`, `docs/journal/frontend.md` (the main session merges these at the end) |

**Precondition:** the main session has run step S0 in PLAN.md §8 (git repo, `docs/` layout, journal files) and created branch `feat/backend`.

## 3. Rules that apply to every task

- **Spring Boot 4, not 3.** Generate from Spring Initializr so starter names are right. Jackson 3 (`tools.jackson.*`), springdoc 3.x, current Spring Security and Kafka APIs. Replace any Boot 3-era code an AI suggests.
- **Schema:** Flyway owns it. Set `ddl-auto=validate` and `open-in-view=false`.
- **Money:** `BigDecimal` in Java, `NUMERIC(19,2)` in SQL. In JSON it's a 2-decimal **string** both ways (contract §1). Never use `double`.
- **Business rules** live in the `Claim` aggregate, not in controllers. `allowedActions` comes from the same code that enforces transitions.
- **Visibility:** a claim the caller may not see returns **404**, not 403.
- **No Lombok:** use records for DTOs and events.
- **Ports:** 8081 (claims), 8082 (reporting), 5432 (Postgres), 9092 (Kafka). If 5432 is taken locally, override it with an environment variable; don't hard-code another port.
- **Delete unused code.** Every line has to be defensible in the walkthrough.

## 4. Tasks

| ID | Task | Depends on | Time | Commit |
|---|---|---|---|---|
| B1 | Infra: Compose + Postgres init | S0 | 10 | `chore(infra): postgres and kafka compose with healthchecks` |
| B2 | Maven skeleton and config | B1 | 15 | `chore(backend): maven modules and service skeletons` |
| B3 | IntelliJ run configs | B2 | 5 | `chore(backend): shared intellij run configurations` |
| B4 | Schema and seed data | B2 | 12 | `feat(claims): schema and seed data` |
| B5 | Claim aggregate, state machine, allowedActions + tests | B4 | 18 | `feat(claims): claim lifecycle with state machine tests` |
| B6 | JWT login and security | B4 | 12 | `feat(claims): jwt login and role security` |
| B7 | Claims REST API per contract | B5, B6 | 25 | `feat(claims): claim REST API with scoping and problem details` |
| B8 | Swagger + web-layer tests | B7 | 8 | `test(claims): web tests for scoping and errors` |
| B9 | Event contracts + after-commit publishing | B7 | 10 | `feat(events): event contracts and after-commit publishing` |
| B10 | Reporting projections + idempotent consumer | B9 | 12 | `feat(reporting): idempotent claim projections` |
| B11 | Dashboard endpoints | B10 | 8 | `feat(reporting): exposure and workload endpoints` |
| B12 | Replay mode | B10 | 5 | `feat(reporting): replay from earliest offset` |
| B13 | Integration tests (Testcontainers) | B11 | 10 | `test: event flow integration tests` |

**If short on time, cut in this order:** B12, then B8 down to one test. Never cut B5, B10's idempotency, or B13's duplicate-event test.

### B1 — Infra (10 min)
- `docker-compose.yml`:
  - `postgres:16` on 5432, with a named volume.
  - `infra/postgres/init.sql` mounted at `/docker-entrypoint-initdb.d/`.
  - `apache/kafka:3.7.0` single-node KRaft on 9092 (advertised `localhost:9092`).
- Healthchecks: `pg_isready` for Postgres; `kafka-topics.sh --bootstrap-server localhost:9092 --list` for Kafka.
- `init.sql`: users `claims` / `reporting` (password = the user name, dev only), databases `claimsdb` / `reportingdb`, each owned by its user.
- **Check:** `docker compose up -d` and `docker compose ps` show both containers healthy. `docker compose exec postgres psql -U claims -d claimsdb -c 'select 1'` works.

### B2 — Maven skeleton (15 min)
- Generate `claims-service` and `reporting-service` from Spring Initializr:
  - Boot 4.x, Java 25, Maven, Jar, group `com.example.claims`.
  - Dependencies: Spring Web MVC, Validation, Spring Data JPA, PostgreSQL Driver, Flyway, Spring for Apache Kafka, Spring Security, OAuth2 Resource Server, Actuator, Testcontainers.
- Parent `pom.xml` (`packaging pom`, Boot parent 4.x, `java.version` 25) with modules `event-contracts`, `claims-service`, `reporting-service`. Keep one `mvnw` at the root.
- `event-contracts`: plain jar, no Spring dependency.
- Add springdoc-openapi 3.x to both services by hand.
- `application.yml` per service:
  - port, datasource, `ddl-auto: validate`, `open-in-view: false`
  - Kafka bootstrap `localhost:9092`
  - `app.jwt.secret: ${APP_JWT_SECRET:<32+ char dev default>}`
  - expose actuator `health`
- **Check:** `./mvnw -q verify -DskipTests` passes. Both services start, Flyway logs that it ran, and `GET :8081/actuator/health` and `GET :8082/actuator/health` return UP.

### B3 — IntelliJ run configs (5 min)
- Add to `.run/`:
  - `claims-service` and `reporting-service`.
  - `reporting-service (replay)`, with program argument `--reporting.replay=true`.
  - A compound **Backend** that starts both services.
- Use the *Application* type on each `main` class, so the configs work in Community as well as Ultimate.
- **Check:** after opening the root `pom.xml` in IntelliJ, *Backend* appears in the run list and starts both services.

### B4 — Schema and seed (12 min)
- `claims-service/.../db/migration/V1__schema.sql`:
  - Tables: `market`, `team`, `app_user`, `policy`, `claim`, `info_request`, `claim_note`, `claim_history`; plus `claim_reference_seq`.
  - Money is `NUMERIC(19,2)` + `CHAR(3)`. `claim.version BIGINT NOT NULL DEFAULT 0`.
  - Indexes on `claim(team_id, status)`, `claim(claimant_id)`, `claim(assigned_officer_id)`.
- `V2__seed.sql`:
  - Exactly the users and policies in **contract §7**, with fixed UUIDs, passwords as bcrypt hashes of `password`, and 6 markets with currencies (SGD, HKD, AUD, MYR, THB, IDR).
  - 4 example claims: SG SUBMITTED, SG UNDER_REVIEW assigned to Priya with a reserve, HK AWAITING_INFO assigned to Grace, HK SETTLED. Each has history rows and a `last_activity_at` value, one of them older than 48 h.
- **Check:** the service starts, and `select count(*) from claim` returns 4.

### B5 — Claim aggregate (18 min) — write the test first
- `Claim` entity with intent methods `assign`, `setReserve`, `requestInfo`, `respondToInfo`, `approve`, `settle`, `reject`.
- Each method takes an `Actor(id, role, teamId)`, checks the status and the actor, changes the state, updates `lastActivityAt`, and appends a `ClaimHistory` row.
- `allowedActionsFor(Actor)` implements the **contract §2 table** exactly.
- Exceptions: `InvalidTransitionException` (→ 409), `BusinessRuleException` (→ 422).
- Test: a parameterised JUnit test over every status × action, for the assigned officer, an unassigned officer and the claimant. Also assert that `allowedActionsFor` agrees with whether each call succeeds.
- **Check:** `./mvnw -pl claims-service test` is green.

### B6 — JWT and security (12 min)
- `POST /api/v1/auth/login` checks the bcrypt password and returns `LoginResponse` (contract §3), with the JWT claims from contract §8. Bad credentials → 401 ProblemDetail.
- `SecurityFilterChain`:
  - stateless
  - `/api/v1/auth/**`, `/actuator/health`, `/v3/api-docs/**` and `/swagger-ui/**` permitted
  - everything else authenticated
- Resource server using `NimbusJwtDecoder.withSecretKey`. A converter maps `role` to `ROLE_<role>`. A `CurrentUser` helper builds `Actor` from the JWT.
- **Check:** logging in as `priya.sg@example.com` / `password` returns a token, and `GET /api/v1/claims` without it returns 401.

### B7 — Claims REST API (25 min)
- Controllers and services for every endpoint in **contract §4**. Request and response records match the contract field for field, including `allowedActions` and `version`.
- Query scoping:
  - claimant: `claimant_id = me`
  - officer: `team_id = myTeam`
  - manager: all
- `GET /claims` supports `status`, `assignedTo=me|unassigned`, `market`, `page` and `size`, newest first. Avoid N+1 queries: use fetch joins or a projection for the list.
- Commands check `expectedVersion` against `claim.version`; a mismatch → 409. Creating a claim takes market and currency from the policy and validates the contract §4 rules (422 for an expired policy or an amount over the sum insured).
- Serialise `BigDecimal` as a 2-decimal string and accept strings on input.
- `@RestControllerAdvice` maps errors to ProblemDetail per **contract §6**. 400 includes `errors[]`.
- **Check:** in Swagger, run the full flow: submit (Alex) → assign + request info (Priya) → respond (Alex) → reserve, approve, settle (Priya). Approving a second time returns 409.

### B8 — Swagger + web tests (8 min)
- springdoc bearer security scheme, so Swagger UI's *Authorize* button works.
- MockMvc tests:
  - Alex can't see another claimant's claim (404).
  - Approve without a reserve (422).
  - Stale `expectedVersion` (409).
  - Unauthenticated call (401).
- **Check:** tests are green.

### B9 — Events (10 min)
- `event-contracts`:
  - `EventEnvelope<T>(eventId, eventType, schemaVersion, occurredAt, claimId, actorId, payload)`
  - payload records: `ClaimSubmitted` (reference, marketCode, currency, type, claimedAmount, teamId, createdAt), `ClaimAssigned` (officerId, **officerName**), `ClaimReserveChanged` (reserveAmount, previousReserve), `ClaimStatusChanged` (fromStatus, toStatus, reason), `ClaimSettled` (settledAmount)
- In the claims service layer, raise Spring application events inside the transaction. A `@TransactionalEventListener(phase = AFTER_COMMIT)` sends them with `KafkaTemplate` to `claims.claim-events`, key = claimId, as JSON.
- `NewTopic` bean: 3 partitions. Log publish failures at ERROR, including the eventId. This is the known D4 gap.
- **Check:** after an action in Swagger, the event shows up with `docker compose exec kafka /opt/kafka/bin/kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic claims.claim-events --from-beginning`.

### B10 — Projections (12 min)
- `reporting-service/.../V1__projections.sql`:
  - `claim_summary`: claim_id PK, reference, market_code, currency, team_id, status, officer_id, officer_name, claimed_amount, reserve_amount, created_at, last_activity_at
  - `processed_event`: event_id PK, processed_at
- `@KafkaListener` (group `reporting-service`) → one `@Transactional` handler:
  1. `INSERT INTO processed_event … ON CONFLICT DO NOTHING`
  2. if no row was inserted, return
  3. otherwise apply the event to `claim_summary` (upsert)
- Offsets are committed after the handler returns.
- **Check:** after a claim action, `claim_summary` reflects it within about 2 s.

### B11 — Dashboard endpoints (8 min)
- `GET /api/v1/dashboard/exposure` and `/workload` per **contract §5**.
- Exposure: `SUM(COALESCE(reserve_amount, claimed_amount))` and a count for UNDER_REVIEW, AWAITING_INFO and APPROVED, grouped by market and currency, plus counts by status.
- Workload: per officer — open count, awaiting-info count, oldest open in days, and idle count (`last_activity_at < now() - interval '48 hours'`).
- Scope: an officer sees their own team; a manager sees all.
- Security: the same JWT secret, OFFICER or MANAGER role only.
- **Check:** as Maria, exposure shows SG and HK in their own currencies. As Priya, only SG.

### B12 — Replay (5 min)
- When `reporting.replay=true`, implement `ConsumerSeekAware`:
  1. on partition assignment, truncate both tables once
  2. seek every partition to the beginning
- **Check:** the *reporting-service (replay)* run config rebuilds the same exposure totals.

### B13 — Integration tests (10 min)
- reporting-service, with Testcontainers Postgres + Kafka (`@ServiceConnection`):
  1. publish 3 envelopes and assert the exposure totals
  2. publish one of them again and assert the totals are unchanged
- claims-service: approve a claim, then consume from the topic and assert a `ClaimStatusChanged` with `toStatus=APPROVED`.
- **Check:** `./mvnw verify` is green with Docker running.

## 5. Definition of done

- [ ] `docker compose up -d` and the IntelliJ **Backend** compound start everything with no manual steps.
- [ ] Every endpoint in contract §4 and §5 responds with the contract's exact shape (check field names in Swagger against the contract).
- [ ] The full lifecycle runs in Swagger for the seeded users. 404, 409 and 422 behave as contract §6 says.
- [ ] Exposure changes within about 2 s of a claim action. Duplicate events don't double-count. Replay gives identical totals.
- [ ] `./mvnw verify` is green.
- [ ] One commit per task. `docs/journal/backend.md` has an entry per task.

## 6. Report back (final message to the main session)

1. Tasks done or skipped, with the reason for each skip.
2. Any place the implementation differs from `API_CONTRACT.md`. This should be empty; if not, say exactly what differs.
3. How to start the backend, plus anything surprising (ports, env vars).
4. Test results (`./mvnw verify` summary).
5. The top 3 journal-worthy AI corrections you made.
