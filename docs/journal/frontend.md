# AI Journal — frontend agent

One entry per task in [FRONTEND_TASKS.md](../../.claude/plans/FRONTEND_TASKS.md). Merged into the root `AI_JOURNAL.md` at integration.

```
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
