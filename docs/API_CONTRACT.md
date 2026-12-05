# API Contract — frozen for parallel build

**Status:** v1 frozen · **Owner:** main session (not the backend or frontend agent)
**Read by:** [BACKEND_TASKS.md](../.claude/plans/BACKEND_TASKS.md) (implements it) and [FRONTEND_TASKS.md](../.claude/plans/FRONTEND_TASKS.md) (builds against it with mocks)

The two agents work at the same time, so this file is the only thing they share. **Neither agent edits it.** If an agent finds that something here can't work, it stops that task and reports to the main session. The main session updates this file and tells both agents.

---

## 1. Conventions

| Item | Rule |
|---|---|
| Base path | `/api/v1`. claims-service on `:8081`; reporting-service on `:8082` serves `/api/v1/dashboard/**` |
| Format | JSON, `camelCase` keys, UTF-8 |
| IDs | UUID strings |
| Dates | `incidentDate`, `validFrom`, `validTo`: `YYYY-MM-DD`. Timestamps: ISO-8601 UTC, e.g. `2026-12-04T09:15:00Z` |
| Money | **Decimal strings** with 2 places, e.g. `"12500.00"`, always next to a `currency` (ISO-4217). Strings avoid floating-point loss in JavaScript |
| Auth | `Authorization: Bearer <jwt>` on every call except login |
| Paging | Query `page` (0-based, default 0), `size` (default 20, max 100). Response is a `Page<T>` (below) |
| Concurrency | Every command body carries `expectedVersion` (the claim's `version` from the last read). A mismatch returns **409** |
| Errors | RFC 7807 `application/problem+json` (§6) |

```ts
interface Page<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number; }
```

## 2. Enums

```ts
type Role          = 'CLAIMANT' | 'OFFICER' | 'MANAGER';
type ClaimType     = 'MOTOR' | 'PROPERTY';
type ClaimStatus   = 'SUBMITTED' | 'UNDER_REVIEW' | 'AWAITING_INFO' | 'APPROVED' | 'SETTLED' | 'REJECTED';
type ClaimAction   = 'ASSIGN' | 'SET_RESERVE' | 'REQUEST_INFO' | 'RESPOND_INFO' | 'APPROVE' | 'SETTLE' | 'REJECT';
type MarketCode    = 'SG' | 'HK' | 'AU' | 'MY' | 'TH' | 'ID';
```

**`allowedActions`:** every claim response includes the actions the **current caller** may take now. The server computes it from the status, the role and the assignment. The UI shows buttons only for these actions and never re-implements the state machine.

| Status | Officer (assigned) | Officer (not assigned, same team) | Claimant (owner) |
|---|---|---|---|
| SUBMITTED | — | ASSIGN | — |
| UNDER_REVIEW | SET_RESERVE, REQUEST_INFO, APPROVE*, REJECT | — | — |
| AWAITING_INFO | SET_RESERVE | — | RESPOND_INFO |
| APPROVED | SET_RESERVE, SETTLE | — | — |
| SETTLED / REJECTED | — | — | — |

\* APPROVE is listed only when a reserve has been set. A MANAGER may ASSIGN in any team while the claim is SUBMITTED.

## 3. Types

```ts
interface UserInfo   { id: string; name: string; email: string; role: Role; teamId: string | null; marketCode: MarketCode | null; }
interface LoginRequest  { email: string; password: string; }
interface LoginResponse { token: string; expiresAt: string; user: UserInfo; }

interface Policy {
  policyNumber: string; productType: ClaimType; marketCode: MarketCode; currency: string;
  sumInsured: string; validFrom: string; validTo: string; active: boolean;   // active = today within validFrom..validTo
}

interface ClaimSummary {
  id: string; reference: string;              // e.g. "CLM-SG-000123"
  type: ClaimType; marketCode: MarketCode; currency: string;
  status: ClaimStatus;
  claimedAmount: string; reserveAmount: string | null;
  claimantName: string;
  assignedOfficerId: string | null; assignedOfficerName: string | null;
  createdAt: string; lastActivityAt: string;
  version: number;
}

interface HistoryEntry { fromStatus: ClaimStatus | null; toStatus: ClaimStatus; actorName: string; reason: string | null; at: string; }
interface InfoRequest  { id: string; question: string; requestedByName: string; requestedAt: string; response: string | null; respondedAt: string | null; }

interface ClaimDetail extends ClaimSummary {
  policyNumber: string; incidentDate: string; incidentLocation: string; description: string;
  settledAmount: string | null; rejectionReason: string | null;
  history: HistoryEntry[];          // oldest first
  infoRequests: InfoRequest[];      // oldest first
  allowedActions: ClaimAction[];
}
```

## 4. claims-service endpoints (`:8081`)

| Method | Path | Role | Body | Success |
|---|---|---|---|---|
| POST | `/api/v1/auth/login` | public | `LoginRequest` | 200 `LoginResponse` · 401 bad credentials |
| GET | `/api/v1/me/policies` | CLAIMANT | — | 200 `Policy[]` (all of the caller's policies, inactive ones included) |
| POST | `/api/v1/claims` | CLAIMANT | `CreateClaimRequest` | 201 `ClaimDetail` + `Location` header |
| GET | `/api/v1/claims` | any | query: `status`, `assignedTo=me\|unassigned`, `market`, `page`, `size` | 200 `Page<ClaimSummary>`, newest `createdAt` first. Claimant: own claims only. Officer: own team. Manager: all |
| GET | `/api/v1/claims/{id}` | owner / team / manager | — | 200 `ClaimDetail` · **404** if the caller may not see it |
| POST | `/api/v1/claims/{id}/assign` | OFFICER, MANAGER | `{ officerId?: string; expectedVersion: number }` (omit `officerId` = assign to self) | 200 `ClaimDetail` |
| PUT | `/api/v1/claims/{id}/reserve` | OFFICER | `{ amount: string; expectedVersion: number }` | 200 `ClaimDetail` |
| POST | `/api/v1/claims/{id}/info-requests` | OFFICER | `{ question: string; expectedVersion: number }` | 201 `ClaimDetail` |
| POST | `/api/v1/claims/{id}/info-requests/{requestId}/response` | CLAIMANT | `{ response: string; expectedVersion: number }` | 200 `ClaimDetail` |
| POST | `/api/v1/claims/{id}/approve` | OFFICER | `{ expectedVersion: number }` | 200 `ClaimDetail` |
| POST | `/api/v1/claims/{id}/settle` | OFFICER | `{ settledAmount: string; expectedVersion: number }` | 200 `ClaimDetail` |
| POST | `/api/v1/claims/{id}/reject` | OFFICER | `{ reason: string; expectedVersion: number }` | 200 `ClaimDetail` |

```ts
interface CreateClaimRequest {
  policyNumber: string; type: ClaimType;
  incidentDate: string;          // not in the future, within the policy's validity
  incidentLocation: string;      // 1–200 chars
  description: string;           // 10–2000 chars
  claimedAmount: string;         // > 0, ≤ policy sumInsured
}
```

Validation limits for UI forms: `question` and `response` 5–1000 chars · `reason` 5–500 chars · `amount` / `settledAmount` > 0. A `settledAmount` above the reserve is allowed.

## 5. reporting-service endpoints (`:8082`)

Data may lag claims-service by a second or two (eventual consistency).

| Method | Path | Role | Success |
|---|---|---|---|
| GET | `/api/v1/dashboard/exposure` | OFFICER, MANAGER | 200 `Exposure` (officer: own team's market; manager: all) |
| GET | `/api/v1/dashboard/workload` | OFFICER, MANAGER | 200 `Workload` (officer: own team; manager: all teams) |

```ts
interface Exposure {
  asOf: string;
  byMarket: { marketCode: MarketCode; currency: string; openCount: number; outstanding: string }[];  // never summed across currencies
  byStatus: { status: ClaimStatus; count: number }[];
}
interface Workload {
  asOf: string;
  officers: { officerId: string; officerName: string; teamId: string; marketCode: MarketCode;
              openCount: number; awaitingInfoCount: number; oldestOpenDays: number | null; idleCount: number }[];  // idle = no activity > 48 h
}
```

`outstanding` = sum of reserve (or claimed amount when no reserve is set) for claims in UNDER_REVIEW, AWAITING_INFO or APPROVED.

## 6. Errors

```ts
interface Problem {
  type: string; title: string; status: number; detail: string; instance: string;
  errors?: { field: string; message: string }[];   // only on 400
}
```

| Status | When | UI behaviour |
|---|---|---|
| 400 | Validation failed | Show `errors[]` against form fields |
| 401 | Missing, invalid or expired token; bad login | Log out, go to `/login` |
| 403 | Role may not call this endpoint at all | Snackbar `detail` |
| 404 | Claim doesn't exist **or the caller may not see it** | "Claim not found" page |
| 409 | Action not allowed in the current status, or stale `expectedVersion` | Snackbar `detail`, then reload the claim |
| 422 | Business rule, e.g. approve without reserve, amount over sum insured, expired policy | Snackbar `detail` |

## 7. Seeded users (password for all: `password`)

| Name | Email | Role | Team / market |
|---|---|---|---|
| Alex Tan | `alex.claimant@example.com` | CLAIMANT | — (policies in SG and HK) |
| Priya Nair | `priya.sg@example.com` | OFFICER | SG |
| Daniel Lim | `daniel.sg@example.com` | OFFICER | SG |
| Grace Wong | `grace.hk@example.com` | OFFICER | HK |
| Kenneth Cheung | `kenneth.hk@example.com` | OFFICER | HK |
| Maria Santos | `maria.manager@example.com` | MANAGER | all |

Alex's policies: `POL-SG-M-1001` (SG, MOTOR, active), `POL-SG-P-1002` (SG, PROPERTY, active), `POL-HK-M-2001` (HK, MOTOR, active), `POL-HK-P-2002` (HK, PROPERTY, **expired**).

## 8. JWT claims (for reference)

`sub` (user id), `name`, `email`, `role`, `teamId` (nullable), `marketCode` (nullable), `iat`, `exp` (8 h). Signed HS256 with the shared secret `APP_JWT_SECRET`. The frontend never decodes the token for decisions; it uses `LoginResponse.user`.
