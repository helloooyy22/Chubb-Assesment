# AI Journal — backend agent

One entry per task in [BACKEND_TASKS.md](../../.claude/plans/BACKEND_TASKS.md). Merged into the root `AI_JOURNAL.md` at integration.

```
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
