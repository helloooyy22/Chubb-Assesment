# Frontend Tasks — agent brief

**Runs in parallel with:** [BACKEND_TASKS.md](BACKEND_TASKS.md) · **Builds against:** [API_CONTRACT.md](../../docs/API_CONTRACT.md) · **Background:** [SPEC.md](../../docs/SPEC.md), [PLAN.md](../../docs/PLAN.md)
**Budget:** about 2 h 15 min (includes the P1 dashboard) · **Suggested agent type:** `angular-expert` (uses the `angular-new-app` and `angular-developer` skills)
**Stack:** Angular (current LTS) · Angular Material · TypeScript strict · VS Code

---

## 1. Brief (paste as the agent's prompt)

> You are the frontend agent for the claims platform take-home. Build the Angular app in `frontend/` by working through the tasks in `.claude/plans/FRONTEND_TASKS.md` in order. The backend is being built at the same time by another agent, so **you build against `docs/API_CONTRACT.md` using an in-app mock backend** (task F3). Switching to the real backend must be a one-line change to an environment flag.
>
> Work on branch `feat/frontend` in your own worktree. Only touch the paths listed under *You own*. Don't edit `docs/API_CONTRACT.md`. If something in it can't work, stop that task and report the problem with a proposed change.
>
> After each task: run its check, commit with the given message, and add an entry to `docs/journal/frontend.md` (what you asked the AI, what you accepted, what you challenged or overrode, and why). Finish with the report described in §6.

## 2. Boundaries

| | Paths |
|---|---|
| **You own** | `frontend/**` (including `frontend/.vscode/`), `docs/journal/frontend.md` |
| **Read only** | `docs/API_CONTRACT.md`, `docs/SPEC.md`, `docs/PLAN.md`, `.claude/plans/FRONTEND_TASKS.md` |
| **Don't touch** | Everything outside `frontend/`: backend modules, `docker-compose.yml`, `README.md`, `AI_JOURNAL.md`, `docs/journal/backend.md` |

**Precondition:** the main session has run step S0 in PLAN.md §8 and created branch `feat/frontend`. You don't need the backend, Docker or Java at any point before integration.

## 3. Rules that apply to every task

- **Modern Angular only:**
  - standalone components, no NgModules
  - signals for state, `computed` for derived state
  - built-in control flow (`@if`, `@for`)
  - `inject()` instead of constructor injection
  - functional guards and interceptors
  - `ChangeDetectionStrategy.OnPush` everywhere
- **Types come from the contract:** `core/api/models.ts` is a direct copy of contract §1–§3 and §5–§6. Don't invent fields. If you need one that isn't there, report it.
- **The UI never re-implements the state machine:** show action buttons only from `claim.allowedActions`.
- **Money stays a string:** display it through the `money` pipe. Never do arithmetic with it in the UI. Send amounts as strings.
- **Errors go through one helper:** handle ProblemDetail per contract §6. 400 maps to form field errors; 409 shows a snackbar and reloads the claim.
- **Angular Material only** for UI components. Use one theme in `styles.scss`, and keep each component's own styles small.
- **Accessibility:** every form field has a label, every icon button has an `aria-label`, and focus is visible.
- **Delete what you don't use.** Every line has to be defensible in the walkthrough.

## 4. Tasks

| ID | Task | Depends on | Time | Commit |
|---|---|---|---|---|
| F1 | Scaffold app, Material, proxy, VS Code config | S0 | 15 | `chore(web): angular app with material, proxy and vscode config` |
| F2 | Core: models, auth, interceptor, guards, errors | F1 | 15 | `feat(web): core auth, interceptor, guards and error handling` |
| F3 | Mock backend implementing the contract | F2 | 20 | `feat(web): mock backend for contract-first development` |
| F4 | Shell and login | F2 | 10 | `feat(web): app shell and login with demo users` |
| F5 | Shared UI: status chip, money pipe, timeline | F2 | 8 | `feat(web): shared status chip, money pipe and timeline` |
| F6 | Claimant: list, report incident, detail | F3, F4, F5 | 25 | `feat(web): claimant claims, report incident and detail` |
| F7 | Staff: queue, detail, action dialogs | F3, F4, F5 | 25 | `feat(web): staff work queue and claim actions` |
| F8 | P1 team dashboard | F7 | 15 | `feat(web): team exposure and workload dashboard` |
| F9 | Ready-for-integration pass | F6–F8 | 5 | `chore(web): integration readiness` |

**If short on time, cut in this order:** F8, then F7's dialogs down to approve and reject. Never cut F3, because integration depends on knowing the mocks match the contract.

### F1 — Scaffold (15 min)
- Use the `angular-new-app` skill: `ng new frontend --routing --style=scss --ssr=false`, strict mode, standalone. Then run `ng add @angular/material` with one M3 theme.
- `proxy.conf.json`: `/api/v1/dashboard` → `http://localhost:8082`, `/api/v1` → `http://localhost:8081`. Set `serve.options.proxyConfig` in `angular.json` so plain `npm start` uses it.
- `src/environments/`: `environment.ts` with `useMocks: true` and `environment.prod.ts` with `useMocks: false`. Wire the file replacement for production builds.
- VS Code config:
  - keep the generated `.vscode/launch.json` and `tasks.json`
  - `extensions.json` recommends `Angular.ng-template`, `dbaeumer.vscode-eslint` and `esbenp.prettier-vscode`
  - `settings.json`: Prettier as default formatter, format on save, workspace TypeScript
- **Check:** `npm start` serves http://localhost:4200, and `npm run build` succeeds.

### F2 — Core (15 min)
- `core/api/models.ts`: the contract types, verbatim.
- `core/api/claims-api.ts` and `core/api/reporting-api.ts`: one method per contract endpoint, returning typed `Observable`s. No logic.
- `core/auth/auth.service.ts`:
  - a `user` signal and a `token`
  - `login()`, `logout()`
  - persist to `sessionStorage`, and restore on load unless expired
  - `isRole()` helper
- `core/auth/auth.interceptor.ts` (functional):
  - adds the bearer token
  - a 401 on anything except login → logout and navigate to `/login`
- `core/auth/role.guard.ts`: `roleGuard(...roles)` → redirect to `/login` or to the user's home.
- `core/errors/problem.ts`:
  - parse `Problem`
  - `showProblem(snackBar, err)`
  - `applyFieldErrors(form, problem)` for 400 responses
- **Check:** it compiles, and a unit test of `applyFieldErrors` passes. This is the only required frontend unit test.

### F3 — Mock backend (20 min)
- `core/mock/mock-backend.interceptor.ts`, registered **only** when `environment.useMocks` is true.
- An in-memory store seeded from **contract §7**:
  - the same users, emails and policies
  - 4 claims matching the backend seed (SG SUBMITTED; SG UNDER_REVIEW assigned to Priya with a reserve; HK AWAITING_INFO assigned to Grace; HK SETTLED)
- Implements every endpoint in contract §4 and §5:
  - login accepts `password` for any seeded email and returns a fake token
  - scoping by role: claimant sees own claims, officer sees own team, manager sees all
  - the **contract §2 transition table** and `allowedActions`
  - `version` increments on every command, and a stale `expectedVersion` returns 409
  - ProblemDetail errors: 400, 404, 409, 422
  - exposure and workload computed from the store
- 300 ms simulated latency. Each response is shaped exactly like the contract.
- **Check:** with mocks on, logging in as Alex lists Alex's claims in the browser console via `ClaimsApi`, and an invalid approve returns a 409 Problem.

### F4 — Shell and login (10 min)
- `AppShell`: Material toolbar with the app name, the user's name and role, and a logout button. Lazy routes:
  - `/login`
  - `/claimant/**`, guarded for CLAIMANT
  - `/staff/**`, guarded for OFFICER and MANAGER
  - `/` redirects by role
- Login page:
  - email + password form
  - a *Demo users* list (one button per contract §7 user, which fills the form), clearly labelled as demo-only
  - errors shown inline
- **Check:** each demo user lands on the right home; logout returns to login; a deep link while logged out redirects to login.

### F5 — Shared UI (8 min)
- `StatusChip`: one colour per `ClaimStatus`. The colour isn't the only signal, because the label text is always shown.
- `money` pipe: `(amount: string, currency: string)` → locale-formatted text using `Intl.NumberFormat`, for display only.
- `ClaimTimeline`: renders `history[]` as a vertical list with status, actor, reason and relative time.
- **Check:** the components render with sample data on a scratch route, which you remove afterwards.

### F6 — Claimant (25 min)
- `/claimant` **My claims**: `mat-table` with reference, type, status chip, claimed amount, last update. Each row links to its detail page. Empty state: "No claims yet", with a *Report an incident* button.
- `/claimant/new` **Report an incident**: a reactive form.
  - Fields: policy select from `/me/policies`, with inactive policies shown disabled and marked "expired"; type (preset from the policy's product type); incident date (datepicker, max today); location; description; claimed amount.
  - Validation matches contract §4.
  - On submit, go to the new claim's detail page. A 400 maps to field errors; a 422 shows a snackbar.
- `/claimant/claims/:id` **Claim detail**:
  - facts, status chip, timeline
  - an *Information requested* card for any info request without a response, shown only when `allowedActions` has `RESPOND_INFO`, with a reply box
  - the decision panel when SETTLED (settled amount) or REJECTED (reason)
  - polls every 15 s with `timer` + `switchMap` + `takeUntilDestroyed`, and pauses while the reply box has unsaved text
- **Check:** with mocks, Alex can submit a claim, see it in the list, and answer an info request on the HK AWAITING_INFO claim, which moves it to UNDER_REVIEW.

### F7 — Staff (25 min)
- `/staff` **Work queue**:
  - `mat-tab-group` with *My claims* (`assignedTo=me`) and *Unassigned* (`assignedTo=unassigned`)
  - columns: reference, market, type, status, claimant, claimed amount, reserve, age (from `createdAt`), and a flag when idle more than 48 h
  - status and market filters; `matSort` on age; `mat-paginator` wired to `page` and `size`
- `/staff/claims/:id` **Claim detail**: facts, timeline, info requests, and an **action bar built only from `allowedActions`**. Dialogs:
  - Set reserve (amount)
  - Request info (question)
  - Settle (settled amount, defaulting to the reserve)
  - Reject (reason)
  - Assign to me, and Approve, use a confirm step instead of a dialog
- Every command sends `expectedVersion`. A 409 shows the `detail` text and reloads; a 422 shows a snackbar.
- **Check:** with mocks, Priya assigns the SG SUBMITTED claim, sets a reserve, approves and settles it. Buttons appear and disappear exactly as contract §2 says.

### F8 — Team dashboard, P1 (15 min)
- `/staff/dashboard` (link in the toolbar for OFFICER and MANAGER):
  - **Exposure** cards: one per market and currency, showing outstanding amount and open count. Never total across currencies.
  - **Status** counts: a simple chip row.
  - **Workload** table: officer, open, awaiting info, oldest open (days), idle.
- Show the `asOf` time and a *Refresh* button. Add a note that figures can lag a couple of seconds behind (eventual consistency).
- **Check:** with mocks, Maria sees SG and HK; Priya sees SG only.

### F9 — Ready for integration (5 min)
- `npm run build` has no errors or warnings, and lint is clean if ESLint was added.
- No `console.log` left, and the scratch route is removed.
- `frontend/README.md` (short): how to run with mocks; how to run against the real backend (set `useMocks: false` in `environment.ts`, start the backend, then run `npm start`); a demo-user table.
- **Check:** with `useMocks: false` and no backend running, the login page loads and a login attempt shows a clear "can't reach the server" message, not a blank screen.

## 5. Definition of done

- [ ] `npm start` runs the full claimant and staff flows against the mock backend for every contract §7 user.
- [ ] Every API call goes through `ClaimsApi` or `ReportingApi`, typed with the contract models. No field names exist that aren't in the contract.
- [ ] Action buttons come only from `allowedActions`. 400, 409 and 422 are handled as contract §6 says.
- [ ] Turning off mocks is a one-line change, and the proxy routes to 8081 and 8082.
- [ ] `npm run build` is clean. One commit per task. `docs/journal/frontend.md` has an entry per task.

## 6. Report back (final message to the main session)

1. Tasks done or skipped, with the reason for each skip.
2. Any assumption you had to make where the contract was silent. Each one is a likely integration bug.
3. How to run with mocks and against the real backend.
4. Build result.
5. The top 3 journal-worthy AI corrections you made.
