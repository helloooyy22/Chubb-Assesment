# Build Plan — Claims Platform

**Source:** [SPEC.md](SPEC.md) (moves to `docs/SPEC.md` in step 0.1) · **Budget:** 5 h hard cap, P0 done by 4 h
**Stack:** Java 25 · Spring Boot 4.x · Maven (wrapper) · PostgreSQL 16 + Flyway · Kafka (KRaft) · Angular (current LTS) + Angular Material

This plan turns the spec into ordered build steps. Each phase ends with a check you can run and a commit. Each phase also gets an `AI_JOURNAL.md` entry, written as you go.

---

## 1. Repository layout

```
chubb-claims/                      (this folder)
├── pom.xml                        parent POM: Java 25, Spring Boot 4.x, modules; mvnw wrapper
├── event-contracts/               plain Java records for the Kafka envelope + payloads (no Spring)
├── claims-service/                :8081  system of record
│   └── src/main/resources/db/migration/   V1__schema.sql, V2__seed.sql
├── reporting-service/             :8082  read models
│   └── src/main/resources/db/migration/   V1__projections.sql
├── frontend/                      Angular app, proxy.conf.json → 8081 / 8082
├── infra/postgres/init.sql        creates claimsdb + reportingdb and their users
├── docker-compose.yml             postgres:16 + Kafka (KRaft) with healthchecks
├── docs/
│   ├── SPEC.md
│   └── ARCHITECTURE.md
├── AI_JOURNAL.md
└── README.md
```

**Why a shared `event-contracts` module:** the event schema is defined in one place, and both services compile against it. It's a small amount of coupling, limited to the event types themselves. The alternative is to copy the records into each service, which allows silent drift. Be ready to defend this in the Q&A, because "why not schema registry?" is the follow-up. The answer: that's P2, and the envelope already carries `schemaVersion`.

### IDE setup

The backend is built in **IntelliJ IDEA** and the frontend in **VS Code**. Each IDE opens only its own part of the repo, so neither indexes the other's files.

**IntelliJ IDEA — backend**

| Item | Setup |
|---|---|
| Open | Open the root `pom.xml` **as a project**. IntelliJ imports `event-contracts`, `claims-service` and `reporting-service` as Maven modules |
| Exclude | Right-click `frontend/` → *Mark Directory as → Excluded*, so IntelliJ doesn't index `node_modules` |
| JDK | *Project Structure → SDK*: JDK 25 (IntelliJ can download it), language level 25 |
| Maven | *Settings → Build Tools → Maven*: set the Maven home to **Use Maven wrapper**, so IntelliJ and the command line use the same `mvnw` |
| Run configs | Saved as files in `.run/` and committed, so they appear on any machine: `claims-service`, `reporting-service`, `reporting-service (replay)` (adds `--reporting.replay=true`), and a compound **Backend** that starts both. Ultimate has the *Spring Boot* configuration type; on Community, use an *Application* configuration on each `main` class, which works the same |
| Docker | Start infra with `docker compose up -d` in IntelliJ's terminal. On Ultimate, the *Services* tool window can run `docker-compose.yml` with one click |
| Database | Ultimate: *Database* tool window → connect to `claimsdb` and `reportingdb` on `localhost:5432`, which helps when showing projections in the demo. Community: `docker compose exec postgres psql -U claims claimsdb` |
| Tests | Run JUnit from the gutter icons. Docker Desktop must be running for the Testcontainers tests |
| Plugins | None required. The bundled Spring and Docker support is enough. No Lombok, since the code uses records |

**VS Code — frontend**

| Item | Setup |
|---|---|
| Open | Open the **`frontend/` folder**, not the repo root, so the Angular tooling finds `angular.json` straight away |
| Generated config | `ng new` already creates `frontend/.vscode/` with `extensions.json`, `launch.json` (Chrome debugging) and `tasks.json` (`npm start`). Keep and commit them |
| Extensions | Recommended in `extensions.json`: **Angular Language Service** (`Angular.ng-template`), **ESLint** (`dbaeumer.vscode-eslint`), **Prettier** (`esbenp.prettier-vscode`) |
| Settings | `frontend/.vscode/settings.json`: Prettier as the default formatter, format on save, use the workspace TypeScript version |
| Proxy | Set `serve.options.proxyConfig: "proxy.conf.json"` in `angular.json`, so plain `npm start` routes `/api/v1` to the backends |
| Run and debug | `npm start` in the VS Code terminal → http://localhost:4200. *Run and Debug → ng serve* attaches Chrome for breakpoints in TypeScript |
| Lint | Optional: `ng add @angular-eslint/schematics` if time allows |

**Daily start order**
1. Docker Desktop running → `docker compose up -d`.
2. IntelliJ: run the **Backend** compound (both services; Flyway migrates on startup).
3. VS Code: `npm start`, then open http://localhost:4200.

## 2. Time checkpoints

| Elapsed | Must be true | If not |
|---|---|---|
| 0:25 | Compose healthy, both services boot, Flyway ran, Angular serves | Drop `event-contracts` module; inline records |
| 1:40 | Phase 1 done: full lifecycle works in Swagger, state-machine tests green | Skip notes endpoint and manager-assign; keep self-assign |
| 2:20 | Phase 2 done: exposure updates after a claim action | Skip replay flag; keep idempotency |
| 3:20 | Phase 3 done: both roles' P0 screens work | Staff UI = queue + approve/reject only; rest via Swagger |
| 3:40 | Phase 4 done: README, ARCHITECTURE, journal | — |
| ≤ 5:00 | Buffer used for fixes, then P1 | Stop at 4:45 and commit |

---

## 3. Phases

### Phase 0 — Skeleton (25 min)

| # | Step | Detail |
|---|---|---|
| 0.1 | Git and docs | `git init`, `.gitignore` (Java `target/`, `node_modules/`, `.idea/`; `.run/` and `frontend/.vscode/` stay committed), move `SPEC.md` → `docs/`, create `AI_JOURNAL.md` with the entry template (§6), stub `README.md` |
| 0.2 | Compose | `postgres:16` with `infra/postgres/init.sql` mounted to `/docker-entrypoint-initdb.d/` (creates `claims`/`reporting` users and DBs). `apache/kafka:3.7.0` single-node KRaft on 9092. Healthchecks: `pg_isready`, and `kafka-topics.sh --list` for Kafka |
| 0.3 | Maven | Generate both services from Spring Initializr (Spring Boot 4.x, Java 25, Maven), which also adds the `mvnw` wrapper, so no Maven install is needed. Then add a parent POM (`packaging pom`, Spring Boot parent 4.x, `java.version` 25) with modules `event-contracts`, `claims-service`, `reporting-service` |
| 0.4 | Service dependencies | Pick these in Initializr so the Boot 4 starter names come out right (Boot 4 split several starters out, e.g. Flyway and Kafka now have their own): Spring Web MVC, Validation, Spring Data JPA, PostgreSQL driver, Flyway (+ `flyway-database-postgresql`), Spring for Apache Kafka, Spring Security, OAuth2 Resource Server, Actuator, Testcontainers. Add springdoc-openapi (the 3.x line, built for Boot 4) by hand. Test: the Boot test starter, `spring-kafka-test`, Testcontainers Postgres + Kafka modules |
| 0.5 | Config | `application.yml` per service: port, datasource, `spring.jpa.hibernate.ddl-auto=validate`, `spring.jpa.open-in-view=false`, Kafka bootstrap, `app.jwt.secret` (shared, from env with dev default) |
| 0.6 | Angular | `ng new frontend --routing --style=scss`, `ng add @angular/material`. `proxy.conf.json`: `/api/v1/dashboard` → `http://localhost:8082`, `/api/v1` → `http://localhost:8081` (no CORS needed) |
| 0.7 | IDEs | IntelliJ: open the root `pom.xml`, exclude `frontend/`, set JDK 25 and the Maven wrapper, create and commit the `.run/` configs, including the **Backend** compound. VS Code: open `frontend/`, install the recommended extensions, add `settings.json`, set `proxyConfig` in `angular.json` (see *IDE setup*) |

**Done when:** `docker compose up -d` shows both containers healthy. The IntelliJ **Backend** compound starts both services, and each `/actuator/health` returns UP. `npm start` in VS Code loads the default page.
**Commit:** `chore: project skeleton with compose, maven modules and angular app`

### Phase 1 — claims-service (75 min)

| # | Step | Detail |
|---|---|---|
| 1.1 | Schema | `V1__schema.sql`: `market`, `team`, `app_user`, `policy`, `claim`, `info_request`, `claim_note`, `claim_history`, and `claim_reference_seq`. Money is `NUMERIC(19,2)` + `CHAR(3)` currency. `claim.version BIGINT` is used for optimistic locking. Indexes on `claim(team_id, status)`, `claim(claimant_id)`, `claim(assigned_officer_id)` |
| 1.2 | Seed | `V2__seed.sql`: 6 markets (SG, HK, AU, MY, TH, ID) with currencies, one team per market, users (password `password`, stored as a bcrypt hash): 1 claimant with 4 policies across SG/HK and MOTOR/PROPERTY (one expired), 2 officers each for SG and HK, 1 manager. Include 3–4 pre-existing claims in different states so the queue and dashboard aren't empty |
| 1.3 | Domain + tests first | `Claim` aggregate with intent methods: `assign`, `setReserve`, `requestInfo`, `respondToInfo`, `approve`, `settle`, `reject`. Each method checks the current status and the actor, then appends a `ClaimHistory` entry. Invalid transition → `InvalidTransitionException`; approve without reserve → `BusinessRuleException`. **Write the parameterised unit test first:** every (status × action) pair, expected allow/deny |
| 1.4 | Auth | `POST /api/v1/auth/login` checks bcrypt and issues an HS256 JWT (`sub`=userId, `role`, `teamId`, `name`, exp 8 h). `SecurityFilterChain`: stateless resource server with `NimbusJwtDecoder.withSecretKey`. A converter maps the `role` claim to `ROLE_*`. A `CurrentUser` helper reads the principal |
| 1.5 | Endpoints | Controllers per the spec's API table, request/response DTOs as records. Scoping lives in the service layer: a claimant only gets claims where `claimant_id = me`; an officer only gets claims where `team_id = myTeam`. **Another user's claim returns 404, not 403**, so claim IDs can't be probed. Commands carry `expectedVersion`; a mismatch → 409 |
| 1.6 | Errors | `@RestControllerAdvice` returning `ProblemDetail`: 400 validation (field errors listed), 404, 403, 409 invalid transition / stale version, 422 business rule |
| 1.7 | Swagger | springdoc with a bearer security scheme so the panel can try calls at `/swagger-ui.html` |
| 1.8 | Web tests | `@WebMvcTest` or `@SpringBootTest` + MockMvc: claimant can't see another claimant's claim (404); officer approve without reserve (422); double approve (409) |

**Done when:** in Swagger, log in as the claimant and submit a claim. Then log in as an SG officer and run assign → request info. As the claimant, respond. As the officer, set reserve → approve → settle. All tests pass.
**Commits:** `feat(claims): schema and seed data` · `feat(claims): claim lifecycle with state machine tests` · `feat(claims): jwt login and role security` · `feat(claims): claim REST API with scoping and problem details`

### Phase 2 — Events and reporting-service (40 min)

| # | Step | Detail |
|---|---|---|
| 2.1 | Contracts | `event-contracts`: `EventEnvelope<T>(eventId, eventType, schemaVersion, occurredAt, claimId, actorId, payload)` and payload records `ClaimSubmitted`, `ClaimAssigned` (**include `officerName`** so reporting can label workload without calling claims-service), `ClaimReserveChanged`, `ClaimStatusChanged`, `ClaimSettled` |
| 2.2 | Publish | The claims service layer raises Spring application events inside the transaction. A `@TransactionalEventListener(phase = AFTER_COMMIT)` sends them with `KafkaTemplate`, key = claimId, JSON serialiser. A `NewTopic` bean creates `claims.claim-events` with 3 partitions. Log publish failures loudly (the D4 gap) |
| 2.3 | Projections | `reporting-service` `V1__projections.sql`: `claim_summary` (claim_id PK, reference, market, currency, team_id, status, officer_id, officer_name, claimed_amount, reserve_amount, created_at, last_activity_at) and `processed_event` (event_id PK, processed_at) |
| 2.4 | Consumer | `@KafkaListener` → `@Transactional` handler: `INSERT INTO processed_event … ON CONFLICT DO NOTHING`; if 0 rows were inserted, skip. Otherwise apply the event to `claim_summary` (upsert). Same transaction, so it's exactly-once in effect |
| 2.5 | Queries | Exposure: `SUM(COALESCE(reserve_amount, claimed_amount))` and `COUNT(*)` for status in (UNDER_REVIEW, AWAITING_INFO, APPROVED), grouped by market and currency, plus counts by status. Workload: per officer in the caller's team, open count, awaiting-info count, `MIN(created_at)` of open claims (oldest), and idle count (`last_activity_at < now() - interval '48 hours'`). Both are scoped by the JWT `teamId`; a manager sees all teams |
| 2.6 | Replay | Property `reporting.replay=true`: implement `ConsumerSeekAware`, truncate both tables, and seek to the beginning on assignment. Used once in the demo |
| 2.7 | Tests | reporting-service, Testcontainers Postgres + Kafka: publish 3 envelopes and assert the exposure totals; publish one of them again and assert the totals are unchanged. claims-service: approve a claim and assert a `ClaimStatusChanged` record lands on the topic |

**Done when:** an action in Swagger changes `/api/v1/dashboard/exposure` within about 2 s. Restarting reporting-service keeps the totals. Running with `reporting.replay=true` gives the same totals.
**Commits:** `feat(events): event contracts and after-commit publishing` · `feat(reporting): idempotent projections and dashboard endpoints`

### Phase 3 — Angular thin slice (60 min)

| # | Step | Detail |
|---|---|---|
| 3.1 | Core | `core/models.ts` (mirrors the DTOs), `AuthService` (signal holding the user, token in memory and `sessionStorage`), functional `authInterceptor` (adds the bearer token; 401 → logout and send to `/login`), `roleGuard(role)`, `ClaimsApi`, `ReportingApi`, `problem-snackbar` helper that shows a ProblemDetail's `detail` |
| 3.2 | Shell + login | Toolbar with user, role and logout. Login form, plus quick-pick buttons for seeded users (demo convenience, clearly labelled). Redirects by role |
| 3.3 | Claimant | Lazy `claimant/` routes: **list** (`mat-table`, status chip), **new claim** (reactive form: policy select from `/me/policies`, type, date ≤ today, location, description, amount > 0), **detail** (facts, timeline, open info request with reply box; polls every 15 s with `timer` + `switchMap` + `takeUntilDestroyed`) |
| 3.4 | Staff | Lazy `staff/` routes: **queue** (`mat-tab-group` My claims / Unassigned, `mat-table` with `matSort` on age, status and market filters), **detail** (facts, timeline, and an action bar that shows only the actions valid for the current status; dialogs for reserve, request info, settle amount, reject reason; sends `expectedVersion`, and a 409 shows a snackbar and reloads) |
| 3.5 | Shared | `StatusChip` component (one colour per status), `money` pipe that formats amount + currency |

**Done when:** in the browser, the claimant submits and the officer picks up the claim and requests info. The claimant sees the question within 15 s and replies. The officer approves and settles, and the claimant sees SETTLED with the amount.
**Commits:** `feat(web): core auth, interceptor and guards` · `feat(web): claimant claims, report and detail` · `feat(web): staff queue and claim actions`

### Phase 4 — Docs and handover (20 min)

| # | Step | Detail |
|---|---|---|
| 4.1 | README | Prerequisites (Java 25, Node 26 LTS, Docker Desktop with WSL2; Maven comes via `mvnw`; IntelliJ IDEA for the backend and VS Code for the frontend are recommended but not required), start order (compose → **Backend** compound or `./mvnw spring-boot:run` per service → `npm start`), seeded users table, demo script (§5), reset with `docker compose down -v`, links to Swagger and Kafka |
| 4.2 | ARCHITECTURE.md | Mermaid diagram of services, DBs and topic; decision table (link to the spec's D1–D11); what was cut and why |
| 4.3 | Journal | Fill gaps while they're fresh; add a "what I'd do next" list |

**Commit:** `docs: readme, architecture and journal`

### Buffer — up to 80 min, in this order
1. Fix anything the demo script trips on.
2. P1 team dashboard screen (exposure tiles + workload table) in `staff/dashboard`.
3. P1 transactional outbox (an `outbox` table plus a scheduled poller replacing the after-commit listener).
4. P1 SSE for claim updates.

---

## 4. Testing summary

| Level | What | Where |
|---|---|---|
| Unit | Every status × action pair; reserve rule; actor rule | `claims-service` domain |
| Web | Scoping (404), 409, 422, 401/403 | `claims-service` MockMvc |
| Integration | Publish after commit lands on topic | `claims-service` + Testcontainers Kafka/Postgres |
| Integration | Projection totals; duplicate event ignored | `reporting-service` + Testcontainers |
| Manual | Demo script end to end | Browser + Swagger |

No frontend unit tests in P0; mention this as a conscious cut.

## 5. Demo script (walkthrough, ~8 min of the 15–20)

1. **Architecture** (2 min): diagram; REST vs Kafka line; why two services and two databases.
2. **Claimant** files a motor claim in SG → status SUBMITTED.
3. **SG officer** sees it under Unassigned → assigns to self → requests a photo description.
4. **Claimant** sees AWAITING_INFO and the question → replies.
5. **Officer** sets a reserve → approves → settles. Show a 409 by trying to approve again in Swagger.
6. **Manager** dashboard (or `/dashboard/exposure` in Swagger): SG exposure moved, then dropped on settlement.
7. **Resilience moment:** restart reporting-service with `reporting.replay=true`; the same totals come back. Explain the idempotency table.
8. Open the commit history and `AI_JOURNAL.md`.

## 6. Working with AI

**Journal entry template** (one per meaningful exchange, not polished):

```
### HH:MM — <topic>
Asked: <one line>
Accepted: <what>
Challenged / overrode: <what and why>
```

**Things to check in AI output** (likely journal material):
- Kafka used for commands, or the UI waiting on Kafka → reject (D2).
- `ddl-auto=update` or `create` → reject; Flyway owns the schema.
- `double` for money → reject; use `BigDecimal` and `NUMERIC(19,2)`.
- A Kafka send inside the transaction, before commit → move it to AFTER_COMMIT.
- 403 for another user's claim → change to 404.
- Controllers containing business rules → move them into the aggregate.
- A consumer that isn't idempotent, or that commits the offset before the database write → fix.
- `open-in-view` left on, or N+1 queries on the claim list → fix.
- Over-generated code (unused DTOs, layers) → delete; you must defend every line.
- Spring Boot 3-era code: old starter names (`spring-boot-starter-web`, plain `flyway-core`), Jackson 2 `com.fasterxml.jackson.databind` imports where Boot 4 uses Jackson 3, springdoc 2.x, or deprecated Spring Security / Kafka APIs → update to the Boot 4 equivalents. AI tools are trained mostly on Boot 3, so expect this often.

## 7. Q&A prep (have one-line answers ready)

- Why not one service? · Why not Kafka for commands? · Why after-commit instead of outbox? · What if Kafka is down when a claim is approved? · Why one topic? · How do you rebuild reporting? · Why 404 instead of 403? · Why a shared JWT secret? · How would multi-currency group exposure work? · What would you do with more time? (outbox, SSE, attachments, OIDC, FX, frontend tests, CI)

## 8. Parallel execution

Phases 0–3 run as **two agents at the same time**, and each follows its own task file. The only thing they share is a frozen contract.

| File | For | Contents |
|---|---|---|
| [API_CONTRACT.md](API_CONTRACT.md) | Both (read only) | Endpoints, JSON types, enums, `allowedActions` table, errors, seeded users |
| [BACKEND_TASKS.md](../.claude/plans/BACKEND_TASKS.md) | Backend agent (`spring-boot-expert`) | B1–B13: infra, Maven modules, claims-service, events, reporting-service, tests (~2 h 30 min) |
| [FRONTEND_TASKS.md](../.claude/plans/FRONTEND_TASKS.md) | Frontend agent (`angular-expert`) | F1–F9: scaffold, core, **mock backend**, claimant and staff screens, P1 dashboard (~2 h 15 min) |

The frontend doesn't wait for the backend: it builds against an in-app mock backend that implements the contract, then switches to the real one with an environment flag.

```
S0 setup (main, ~10 min)
   ├── feat/backend  : B1 → B13   (backend agent, own worktree)
   └── feat/frontend : F1 → F9    (frontend agent, own worktree)
I1–I4 integration (main, ~40 min)
```

**S0 — setup (main session, before either agent starts)**
1. `git init`; `.gitignore` (`target/`, `node_modules/`, `.idea/`; keep `.run/` and `frontend/.vscode/`).
2. Move `SPEC.md`, `PLAN.md`, `API_CONTRACT.md` and `claims-platform-spec.html` into `docs/`. The task files stay in `.claude/plans/`. Update their header links from `../../X.md` to `../../docs/X.md`, and the links to them in `docs/PLAN.md` and `docs/API_CONTRACT.md` to `../.claude/plans/…`. Commit `.claude/plans/` and `.claude/agents/`: don't gitignore `.claude/`, or the agents' worktrees won't have their briefs.
3. Create `AI_JOURNAL.md` (the template from §6), `docs/journal/backend.md`, `docs/journal/frontend.md`, and a stub `README.md`.
4. First commit on `main`. Create branches `feat/backend` and `feat/frontend`, each in its own worktree.

**Rules while the agents run**
- Each agent touches only the paths its task file says it owns, so the two branches can't conflict.
- Nobody edits `docs/API_CONTRACT.md` except the main session. If an agent needs a change, it stops and reports. The main session updates the contract and tells both agents.
- Each agent writes its own journal file. The main session merges them into `AI_JOURNAL.md` in I4.

**I1–I4 — integration (main session, after both agents report)**

| Step | Work |
|---|---|
| I1 | Merge `feat/backend`, then `feat/frontend`, into `main` (no shared files, so no conflicts expected) |
| I2 | Set `useMocks: false`; start compose → IntelliJ **Backend** → `npm start` |
| I3 | Run the §5 demo script end to end; fix contract mismatches (check both agents' report items 2 first) |
| I4 | Phase 4: README, `docs/ARCHITECTURE.md`, merge both journals into `AI_JOURNAL.md`, final commit |
