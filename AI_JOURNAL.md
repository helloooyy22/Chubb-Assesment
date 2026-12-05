# AI Working Journal

A running log of how AI was used to build this project: what I asked, what I accepted, what I challenged and what I overrode, with brief reasoning. Not polished.

The backend and frontend were built by two agents in parallel. Each kept its own log ([backend](docs/journal/backend.md), [frontend](docs/journal/frontend.md)), merged here at the end. Entries from the main session (spec, plan, setup, integration) go directly below.

**Entry format**

```
### HH:MM — <topic>
Asked: <one line>
Accepted: <what>
Challenged / overrode: <what and why>
```

---

## Main session

### Spec and plan
Asked: turn the take-home brief into a spec, then a build plan, then a backend/frontend task split for parallel agents.
Accepted: two services (claims + reporting) with REST for commands and Kafka for events; a frozen API contract so the frontend can build against mocks.
Challenged / overrode: switched the database from H2 to PostgreSQL so data survives restarts and the SQL matches production. Moved to Java 25 / Spring Boot 4 from the AI's initial Java 21 / Boot 3 suggestion.

### Setup (S0)
Asked: create the repo layout, docs folder, journal files and agent branches.
Accepted: `docs/` for spec, plan and contract; task briefs in `.claude/plans/` so agents find them in their worktrees.
Challenged / overrode: —

### Parallel build
Asked: launch the backend and frontend agents in separate worktrees against the frozen contract.
Accepted: two branches (feat/backend, feat/frontend) with no overlapping paths, so the merges were conflict-free.
Challenged / overrode: the backend agent stopped when Docker wasn't running instead of working around it; I started Docker and resumed the same agent rather than relaunching it. Agent worktrees live under `.claude/worktrees/`, which was then gitignored.

### Integration (I1–I4)
Asked: merge both branches and integrate.
Accepted: merged feat/backend, then feat/frontend. Ran a scripted API pass of the demo flow against the real services (27 shape and behaviour checks against the contract, all passing). Then ran the whole demo through the UI in a browser: Alex submits and replies, Grace assigns, requests info, reserves, approves and settles, and Maria sees the dashboard.
Challenged / overrode:
- **Idle flag bug.** The work queue flagged *settled* claims as "Idle > 48 h". The dashboard's idleCount counts open claims only, so the queue now skips SETTLED and REJECTED.
- **Replay check.** Restarted reporting-service with `--reporting.replay=true` and diffed exposure and workload before and after. They were identical. The first diff "passed" before replay had actually run: the killed consumer's group membership had to time out (~45 s) before partitions were reassigned. `processed_event` timestamps showed that, so I waited for the rebalance and diffed again.
- **Contract deviations** in the backend, accepted as minor and documented:
  - 400 body validation runs before the 404 visibility check.
  - A market with no open claims has no `byMarket` row.
  - Tokens for users with no team omit `teamId` and `marketCode`.
- **Component layout.** At the user's request, every Angular component was split into its own folder with `.ts`, `.html`, `.scss` and `.spec.ts`. A script moved the files and rewrote imports app-wide. I then wrote a real spec per component (not "should create"), covering buttons from `allowedActions`, confirm-before-approve, the 401 login message, the idle flag and the dialog validation. One spec failed at first because my test fed " 2300.00 " to an amount field; the validator rightly rejects it before trimming, so the test was wrong, not the code.
- **Real backend is the default.** `useMocks` is now false. Mocks remain one flag away for UI-only work.

---

## Backend agent
### HH:MM — B<n> <task>
Asked: <one line>
Accepted: <what>
Challenged / overrode: <what and why>
```

---

### 16:21 — B1 Infra
Asked: Compose with Postgres 16 + KRaft Kafka, healthchecks, init script for two databases/users.
Accepted: Compose layout, pg_isready and kafka-topics healthchecks, init.sql with a DB per service (D11).
Challenged / overrode: Added a fixed compose project name (claims-platform) so volume/container names do not depend on the worktree directory name; made host ports overridable (POSTGRES_PORT, KAFKA_PORT) per the brief rather than hard-coding. Ports 5432/9092 were free.

### 16:25 — B2 Maven skeleton
Asked: Generate both services from start.spring.io (Boot 4, Java 25) and wire a parent POM with event-contracts, claims-service, reporting-service.
Accepted: Initializr output: starter names (spring-boot-starter-webmvc, -flyway, -kafka, -security-oauth2-resource-server), springdoc 3.2.1, Boot 4.2.0, Maven wrapper.
Challenged / overrode: Initializr emitted parent version '4.2.0.RELEASE', which does not exist on Maven Central (404); corrected to 4.2.0. Removed generated HELP.md, per-module .gitignore/wrapper copies and the TestXApplication launcher (unused). reporting-service uses spring-boot-starter-jdbc instead of JPA since it only does SQL upserts and aggregations. Test containers pinned to postgres:16 and apache/kafka:3.7.0 to match compose instead of ':latest'.

### 16:25 — B3 IntelliJ run configs
Asked: Shared .run configs: two services, a replay variant, and a Backend compound.
Accepted: Plain Application-type configs (work in Community). Checked that the main class names match the generated classes.
Challenged / overrode: Could not open IntelliJ in this environment, so the check (Backend appears in run list) is unverified; the XML follows the standard ProjectRunConfigurationManager format.

### 16:26 — B4 Schema and seed
Asked: Flyway V1 schema (8 tables + reference sequence) and V2 seed per contract section 7 with 4 example claims.
Accepted: Schema shape, CHECK constraints for enums, indexes from the brief, seed with relative timestamps so one claim is always idle >48h.
Challenged / overrode: The bcrypt hash was generated with the real Spring Security BCryptPasswordEncoder rather than pasted from memory (an unverifiable hash would break every login). Dropped updated_at from the spec's Claim model: last_activity_at already covers it and nothing reads it. Seed reference numbers use the claim_reference_seq so the next real claim continues at 5.

### 16:30 — B5 Claim aggregate
Asked: Claim aggregate with intent methods, one rule table driving both guards and allowedActions, and an exhaustive status x action x actor test.
Accepted: Design where a single permitted(action, actor) function backs requireAllowed and allowedActionsFor, so the UI list cannot drift from enforcement. Name lookups (actor, officer names) are done in the service via one batch query, so entities hold plain UUIDs instead of ManyToOne users.
Challenged / overrode: Draft idea was a per-status switch for allowedActions plus separate guard code in each method; replaced by the single rule table (statuses allowing each action + who may do it) after noticing the two could disagree. The contract table has no manager action except ASSIGN, so managers cannot approve/reject (409). Reserve changes also write a history row (from=to=status, reason 'Reserve set to ...') so the timeline shows them, which the brief only implies. Test uses 263 parameterised cases (6 statuses x 7 actions x 6 actors) and asserts success iff listed in allowedActions; approve-without-reserve is the one case that is not listed and yields 422 instead of 409, tested separately.

### 16:33 — B6 JWT login and security
Asked: Login endpoint, HS256 resource server, role converter, problem+json 401/403 and a global exception handler.
Accepted: NimbusJwtDecoder.withSecretKey + NimbusJwtEncoder(ImmutableSecret), lambda-DSL chain with per-endpoint role rules, ConfigurationProperties record for the secret, 401/403 written as problem+json by one handler.
Challenged / overrode: Spring's default ProblemDetail omits type (about:blank) and, for validation errors, instance; the contract always lists them, so a Problems helper adds urn:claims:problem:<status> type/title/instance for every error path including framework-generated ones. Also applied the frontend agent's notes: history rows are status transitions only (removed my reserve history row; AWAITING_INFO row's reason is the question text, rejection reason on REJECTED, null otherwise) and edited the not-yet-shared V2 seed accordingly (recreated claimsdb locally). This supersedes the reserve-history decision in the B5 entry.

### 16:37 — B7 Claims REST API
Asked: Controllers, service, mapper and DTOs for contract section 4, with role/visibility scoping, expectedVersion checks, money as strings.
Accepted: Thin controller -> ClaimService -> aggregate layering; Specification-based list (no joins on the list, names via one batch user lookup, so no N+1); BigDecimal handled as validated 2-decimal strings in DTOs rather than Jackson serializer config.
Challenged / overrode: Found by running the full flow with curl: login 500'd for Alex and Maria because JwtClaimsSet.Builder.claim rejects null values (teamId/marketCode are null for them); now omitted when null. Instants showed nanosecond precision that Postgres does not store, so the domain truncates to millis. Future incident date is a 400 (bean validation) per the frontend agent's assumptions, other policy rules 422. Spring's default 400 handler had no instance/type, fixed through a createResponseEntity override. Known deviation from the frontend agent's error precedence: body validation (400) runs before the 404 visibility check because Spring validates before the controller runs.

### 16:38 — B8 Swagger and web tests
Asked: Bearer security scheme for springdoc and MockMvc tests for 404/422/409/401, plus 403, 400 and expired-policy cases.
Accepted: Tests run against the real stack (SpringBootTest + Testcontainers Postgres, seeded data) instead of mocking ClaimService, since the behaviours under test (scoping, version check, rules) live below the controller.
Challenged / overrode: Dropped the Initializr contextLoads test (ClaimApiTest already boots the full context, and it doubled container start-up). No second claimant is seeded, so 'another claimant' is a JWT with a random subject. All tests passed first time, so I checked that the 404/409 assertions are on specific statuses, not just 4xx.

### 16:41 — B9 Events and after-commit publishing
Asked: event-contracts envelope + 5 payload records; ClaimService raises Spring events in the transaction, an AFTER_COMMIT listener sends JSON to claims.claim-events keyed by claimId; 3-partition topic.
Accepted: Diff-based event derivation in the service (compare status/reserve/officer before and after the command) so the aggregate stays free of messaging; sealed ClaimEvent interface gives eventType from the record name; string JSON via our JsonMapper rather than Spring Kafka's serializer config.
Challenged / overrode: AI first wrote a multi-catch of JacksonException | RuntimeException, which does not compile because Jackson 3 exceptions are unchecked (a Jackson 2 habit). Added something the brief did not list: SeedEventBackfill publishes a snapshot of events (once per claim, tracked in event_backfill, V3 migration) for the seeded claims, because seed rows are inserted by SQL and would otherwise never reach reporting, leaving the dashboards empty and breaking 'replay gives identical totals'. Verified the events with kafka-console-consumer (needs MSYS_NO_PATHCONV=1 under Git Bash or the /opt path is mangled).

### 16:46 — B10 Reporting projections
Asked: Flyway projections (claim_summary, processed_event, officer), Kafka listener, and a transactional idempotent handler.
Accepted: String message -> envelope with JsonNode payload -> typed record by eventType; insert-into-processed_event ... ON CONFLICT DO NOTHING first, skip when zero rows, otherwise upsert in the same transaction; ClaimSubmitted uses ON CONFLICT DO NOTHING so a backfill duplicate cannot reset status; last_activity_at only moves forward (greatest).
Challenged / overrode: Two bugs found by running it against the real topic, not by reading: (1) pgjdbc cannot bind java.time.Instant, so timestamps are bound as OffsetDateTime; (2) ClaimSettled built 'last_activity_at = last_activity_at, last_activity_at = greatest(...)' which Postgres rejects, and Spring Kafka's default error handler then skipped those records after 10 attempts (silent data loss), so I reset the group and replayed. Per the frontend agent's request I added an officer table (seeded with the four seeded officers, plus learnt from ClaimAssigned) so workload can list officers with zero open claims; replay will not truncate it.

### 16:47 — B11 Dashboard endpoints
Asked: Exposure and workload endpoints in reporting-service with JWT validation (shared HMAC secret), officer-team scoping and role checks.
Accepted: Plain JdbcClient SQL (COALESCE(reserve, claimed) sum, FILTER aggregates for awaiting/idle counts); exposure byStatus always lists all six statuses (zero-filled) so the UI does not have to.
Challenged / overrode: Workload is driven from the officer table with a LEFT JOIN onto open claims, not from claim_summary, because the frontend agent's manager officer-picker needs officers with zero open claims. Checked manually: Maria sees SG(SGD) and HK(HKD) separately, Priya only SG, Alex gets 403, no token 401, and a reserve change shows in exposure within 2 s. Known limitation: a market with no open claims produces no byMarket row for officers (nothing to group on).

### 16:49 — B12 Replay mode
Asked: ConsumerSeekAware on the listener: with reporting.replay=true truncate the projections once and seek all partitions to the beginning.
Accepted: Implemented on the existing listener bean (ConsumerSeekAware has to be the listener itself), guarded by an AtomicBoolean so a later rebalance does not wipe data again; the officer reference table is deliberately kept.
Challenged / overrode: Verified by corrupting claim_summary.reserve_amount by hand, running with --reporting.replay=true and seeing the original reserves restored. Truncating in onPartitionsAssigned happens before the first poll, so no record can be applied to a half-cleared table.

### 16:55 — B13 Integration tests
Asked: Testcontainers tests: reporting (events -> exposure, plus redelivered event) and claims (approve -> ClaimStatusChanged on the topic).
Accepted: Kafka and Postgres containers via @ServiceConnection; await() instead of sleeps; a same-key marker event after the duplicate so the test knows the duplicate was consumed before asserting.
Challenged / overrode: Two corrections: the first claims test timed out because my consumer read bootstrap servers from the spring.kafka.bootstrap-servers property (localhost:9092 = the dev broker) while the app's producer had been rewired to the Testcontainers broker by @ServiceConnection; now the consumer gets the address from the KafkaContainer bean. Because projections are state-based, a plain duplicate of the same value would pass even without idempotency, so the duplicate test redelivers an OLDER reserve (800) after a newer one (900); I proved it bites by disabling the processed_event skip and watching the test fail, then restored it.

---

## Frontend agent

### HH:MM — F<n> <task>
Asked: <one line>
Accepted: <what>
Challenged / overrode: <what and why>
```

---

### 08:20 — F1 Scaffold
Asked: scaffold Angular app (ng new, Material M3, proxy, environments, VS Code config) per the brief.
Accepted: Angular 22 CLI defaults (vitest, zoneless-style config, `app.ts` naming); Material schematic's azure/blue M3 theme.
Challenged / overrode: removed the generated 20 KB placeholder `app.html`, spec and scss and replaced the root component with an inline `<router-outlet />` OnPush template. Production is the default build config, so `npm run build` uses `useMocks: false`; only `ng serve` (development) uses mocks.

### 08:30 — F2 Core
Asked: models verbatim from the contract, thin API wrappers, auth service/interceptor/guard, and one Problem helper with a unit test.
Accepted: signal-based AuthService with sessionStorage restore-unless-expired; functional interceptor and `roleGuard(...roles)`.
Challenged / overrode: the contract lists command bodies only as a table, so I declared them as named interfaces in `models.ts` (flagged as derived, not verbatim). `parseProblem` also synthesises a Problem for status 0 / non-problem bodies so "can't reach the server" never becomes a blank screen. `applyFieldErrors` returns unmatched messages instead of dropping them silently.

### 08:40 — F3 Mock backend
Asked: in-memory implementation of contract §4/§5 as a functional interceptor, seeded from §7, registered only when `environment.useMocks`.
Accepted: split into seed data, a `MockStore` (pure logic, no Angular HTTP plumbing) and a thin interceptor; the store is unit-tested directly (scoping, 409 on invalid approve, stale version, happy path to SETTLED, exposure per currency).
Challenged / overrode: fixed check order to 403, 404, 400, 409 (version), 409 (state), 422, so "approve without reserve" returns 422 (contract §6) rather than 409 even though APPROVE is absent from `allowedActions`. Mock money maths uses integer cents (BigInt), never floats. The seed is built relative to "now" so the 48 h idle flag and policy `active` stay true over time.

### 08:50 — F4 Shell and login
Asked: lazy routes with role guards, a Material toolbar shell, and a login form with a demo-users list.
Accepted: `/` redirect implemented as a functional guard returning a UrlTree; login errors shown inline (401 mapped to a friendly message, status 0 shows the "can't reach the server" detail from `parseProblem`).
Challenged / overrode: verified in the browser (not just the build) that each demo user lands on the right home, logout returns to /login and a deep link while signed out redirects. I used text buttons rather than icon buttons so no unlabeled icon controls exist. Demo users live in one file so they can be deleted before production.

### 09:00 — F5 Shared UI
Asked: StatusChip, money pipe, ClaimTimeline.
Accepted: label text always shown in the chip; relative time via `Intl.RelativeTimeFormat` in a small `timeAgo` pipe (absolute time in the tooltip).
Challenged / overrode: the first money pipe draft used `Number(amount)`, which loses precision for large decimals. I switched to passing the string straight to `Intl.NumberFormat` (exact decimal formatting) and added a unit test with a 16-digit value; the cast is needed only because the bundled TS lib types `format` as number/bigint. I skipped the scratch route: the components are exercised for real on the F6 pages, which avoids adding and then deleting throwaway code.

### 09:25 — F6 Claimant
Asked: claims list, report-incident reactive form, and detail page with info-request reply and 15 s polling.
Accepted: `rxResource` for the list and policies; a shared `ClaimFacts` component (facts, decision panel, info-request history) so the staff detail page in F7 reuses it rather than duplicating markup.
Challenged / overrode: my first draft of the reply box used a bare `FormControl`, which `applyFieldErrors(form, ...)` cannot take, so I wrapped it in a `FormGroup`. The poll must not overwrite typing, so the `timer` stream is filtered while the reply box has text; a 409 clears it and forces a reload via a `refresh$` subject. The type select is disabled (preset from the policy) so the form reads it with `getRawValue()`. No client-side `claimed <= sumInsured` check: that needs money arithmetic, which the brief forbids, so the 422 snackbar covers it. Browser-verified: Alex submits a claim, sees it listed, and answers the HK info request (status moves to UNDER_REVIEW). The dev server's watcher got stuck on half-written files, which I fixed by restarting it.

### 09:55 — F7 Staff
Asked: work queue (tabs, filters, sort, paging), claim detail with an action bar from `allowedActions`, dialogs for reserve/info/settle/reject, confirm step for assign/approve.
Accepted: a single generic `ActionDialog` (amount or text) instead of four near-identical dialogs; `ClaimQueue` reused by both tabs; inline confirm card rather than a dialog for assign/approve, as the brief says.
Challenged / overrode: (1) the dialog's `<form (ngSubmit)>` had a bare `FormControl` and no `FormGroup`, so Angular did not intercept the submit and the browser did a native form post, reloading the page and wiping the in-memory mock state. I only spotted it because my browser script reported "page navigated"; fixed by wrapping the control in a `FormGroup`. (2) The contract has no officer-list endpoint, yet a MANAGER's ASSIGN needs an `officerId`, so the manager's confirm card lists officers from the reporting workload for the claim's market. (3) Sorting by age only reorders the loaded page because the contract's list sorts server-side by createdAt only. Browser-verified: Priya assigns CLM-SG-000001, sets a reserve, approves and settles, and the buttons appear and disappear exactly per contract §2 (Approve only after a reserve; nothing once SETTLED). Settle defaults to the reserve.

### 10:10 — F8 Team dashboard
Asked: exposure cards per market and currency, status chip row, workload table, as-of time, refresh and an eventual-consistency note.
Accepted: two `rxResource`s with a shared Refresh button; the exposure cards render the contract's `outstanding` string through the money pipe and are never summed.
Challenged / overrode: the first draft had a clumsy `@if (... ; as _)` alias and "1 open claims" grammar; both fixed. Browser-verified: Maria sees SG and HK cards plus all four officers, Priya sees SG only. The seeded UNDER_REVIEW claim is 3 days idle so the idle column shows 1 for Priya, matching the 48 h rule.

### 10:20 — F9 Integration readiness
Asked: clean build, no console.log, README, and the no-backend login check.
Accepted: README with mock/real run instructions and the demo-user table; build and the 8 unit tests are clean; the only `console` call is the generated `main.ts` bootstrap `console.error`.
Challenged / overrode: I actually ran the no-backend case with `useMocks: false` instead of assuming it works. The dev proxy answers 502 with a plain-text body, which `parseProblem` showed as a generic "Something went wrong". I now treat 0/502/503/504 as unreachable, and the login page shows "Can't reach the server. Check that the backend is running and try again." `useMocks` is back to true. There was no scratch route to remove (see F5).
