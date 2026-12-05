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
