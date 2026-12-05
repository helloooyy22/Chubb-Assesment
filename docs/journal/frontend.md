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
