# Claims platform frontend

Angular 22 (standalone, signals, OnPush) with Angular Material. It talks to the API described in `docs/API_CONTRACT.md`.

## Run with the in-app mock backend (default)

```bash
npm install
npm start          # http://localhost:4200
```

`src/environments/environment.ts` has `useMocks: true`. The mock backend is an HTTP interceptor
(`src/app/core/mock/`) that implements the contract in memory. Data resets when you reload the page.

## Run against the real backend

1. Set `useMocks: false` in `src/environments/environment.ts` (the only change needed).
2. Start claims-service on `:8081` and reporting-service on `:8082`.
3. `npm start`. `proxy.conf.json` sends `/api/v1/dashboard` to `:8082` and the rest of `/api/v1` to `:8081`.

If the backend is down, the login page shows "Can't reach the server".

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
