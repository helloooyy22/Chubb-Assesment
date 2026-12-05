# Claims Platform

Take-home build of a motor and property claims platform for APAC markets:
- Claimants report and track claims.
- Claims officers assess, reserve, approve and settle claims.
- Managers see workload and outstanding exposure per market.

**Stack:** Angular 22 + Angular Material · Java 25 / Spring Boot 4.2 · PostgreSQL 16 + Flyway · Kafka 3.7 (KRaft)

| Doc | What it holds |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Services, data flow, key decisions and what was cut |
| [docs/SPEC.md](docs/SPEC.md) | What is being built and why: decisions, domain model, requirements |
| [docs/API_CONTRACT.md](docs/API_CONTRACT.md) | The HTTP contract between frontend and backend |
| [docs/PLAN.md](docs/PLAN.md) | Build order, time checkpoints, demo script |
| [AI_JOURNAL.md](AI_JOURNAL.md) | How AI was directed, challenged and overridden |

## Prerequisites

- JDK 25 (Maven is not needed; the repo ships the Maven wrapper)
- Node 22+ and npm
- Docker Desktop (for Postgres and Kafka)

Ports used: 5432 (Postgres), 9092 (Kafka), 8081 (claims-service), 8082 (reporting-service), 4200 (Angular). If 5432 or 9092 is taken, set `POSTGRES_PORT` or `KAFKA_PORT` before starting compose and the services.

## Run it

### 1. Infrastructure

```powershell
docker compose up -d
```

This starts Postgres (with `claimsdb` and `reportingdb`, created by `infra/postgres/init.sql`) and Kafka. Wait until `docker compose ps` shows both as healthy.

### 2. Backend

**IntelliJ:** open the repo root as a Maven project and run the shared **Backend** compound configuration (in `.run/`). It starts both services.

**Command line:**

```powershell
./mvnw -DskipTests package
```

```powershell
java -jar claims-service/target/claims-service-0.0.1-SNAPSHOT.jar
```

```powershell
java -jar reporting-service/target/reporting-service-0.0.1-SNAPSHOT.jar
```

Run each service in its own terminal. Flyway creates the schema and seed data on first start. claims-service also publishes events for the seeded claims, so the dashboards are populated straight away.

Swagger UI: http://localhost:8081/swagger-ui/index.html (claims) and http://localhost:8082/swagger-ui/index.html (reporting). To try a secured endpoint, call `POST /api/v1/auth/login` and paste the token into **Authorize**.

### 3. Frontend

```powershell
cd frontend; npm install; npm start
```

Open http://localhost:4200. The dev proxy sends `/api/v1/dashboard` to `:8082` and the rest of `/api/v1` to `:8081`. To run the UI without a backend, see [frontend/README.md](frontend/README.md) (in-memory mock mode).

## Demo users

All passwords are `password`. The login page has one-click buttons for each user.

| User | Email | Role | Sees |
|---|---|---|---|
| Alex Tan | alex.claimant@example.com | Claimant | Own claims; can report incidents and answer info requests |
| Priya Nair, Daniel Lim | priya.sg@example.com, daniel.sg@example.com | Officer, SG | SG claims; SG team dashboard |
| Grace Wong, Kenneth Cheung | grace.hk@example.com, kenneth.hk@example.com | Officer, HK | HK claims; HK team dashboard |
| Maria Santos | maria.manager@example.com | Manager | All markets; can assign claims to officers |

Seeded policies for Alex: POL-SG-M-1001 (motor), POL-SG-P-1002 (property), POL-HK-M-2001 (motor), POL-HK-P-2002 (property, expired).

## Demo flow

1. **Alex** reports a motor incident on POL-SG-M-1001. The claim appears as *Submitted*.
2. **Priya** opens *Unassigned*, assigns it to herself, and sends an info request. The claim moves to *Awaiting info*.
3. **Alex** answers on the claim page. It returns to *Under review*.
4. **Priya** sets a reserve. Only then does *Approve* appear. She approves, then settles.
5. **Maria** opens *Dashboard*. SG outstanding exposure includes the reserve while the claim is open and drops when it settles.

The buttons on every claim come from the server's `allowedActions`, so the UI never offers an action the backend would refuse.

## Tests

```powershell
./mvnw verify
```

```powershell
cd frontend; npm test -- --no-watch
```

The backend tests use Testcontainers (Postgres and Kafka), so Docker must be running. They cover the full status × action × actor rule matrix, API errors (400/404/409/422), event publishing, and idempotent projection under redelivery.

## Reset and replay

- **Wipe all data and start over:** stop the services, then run `docker compose down -v` and `docker compose up -d`. The seed is reapplied on the next start.
- **Rebuild the reporting read models from Kafka:** run reporting-service with `--reporting.replay=true` (or the *reporting-service (replay)* run configuration). It truncates its projections and re-reads the topic from offset 0. The dashboards come back identical.

## Configuration

| Variable | Default | Used by |
|---|---|---|
| `APP_JWT_SECRET` | a dev-only value | Both services; must match. Set a real secret outside local dev. |
| `POSTGRES_PORT` | 5432 | Compose and both services |
| `KAFKA_PORT` | 9092 | Compose and both services |
