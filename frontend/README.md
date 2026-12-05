# Claims platform frontend

Angular 22 (standalone, signals, OnPush) with Angular Material. It talks to the API described in `docs/API_CONTRACT.md`.

## Run against the real backend (default)

1. Start claims-service on `:8081` and reporting-service on `:8082` (see the root README).
2. Run the app:

```bash
npm install
npm start          # http://localhost:4200
```

`proxy.conf.json` sends `/api/v1/dashboard` to `:8082` and the rest of `/api/v1` to `:8081`.
If the backend is down, the login page shows "Can't reach the server".

## Run with the in-app mock backend (no Java needed)

Set `useMocks: true` in `src/environments/environment.ts`, then `npm start`. The mock backend is an HTTP
interceptor (`src/app/core/mock/`) that implements the contract in memory. Data resets when you reload the page.

## Layout

```
src/app/
  core/       api wrappers + models, auth (service, interceptor, guard), problem+json helpers, mock backend
  shared/     status-chip/, claim-facts/, claim-timeline/, money and time-ago pipes, validators
  shell/      app-shell/ (toolbar + router outlet)
  features/   login/, claimant/ (claim-list, claim-new, claim-detail), staff/ (work-queue, claim-queue,
              staff-claim-detail, action-dialog, dashboard)
  testing/    test data builders for specs
```

Every component has its own folder with `<name>.ts`, `<name>.html`, `<name>.scss` and `<name>.spec.ts`.

`npm run build` uses `environment.prod.ts` (`useMocks: false`).

## Tests

```bash
npm test -- --no-watch
```

## Demo users (password for all: `password`)

| Name | Email | Role | Lands on |
|---|---|---|---|
| Alex Tan | alex.claimant@example.com | CLAIMANT | /claimant |
| Priya Nair | priya.sg@example.com | OFFICER (SG) | /staff |
| Daniel Lim | daniel.sg@example.com | OFFICER (SG) | /staff |
| Grace Wong | grace.hk@example.com | OFFICER (HK) | /staff |
| Kenneth Cheung | kenneth.hk@example.com | OFFICER (HK) | /staff |
| Maria Santos | maria.manager@example.com | MANAGER | /staff |

The login page lists these as demo-only buttons.
