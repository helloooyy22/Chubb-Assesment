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
