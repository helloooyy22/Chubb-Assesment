import { HttpHeaders, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import {
  ClaimAction,
  ClaimDetail,
  ClaimStatus,
  ClaimSummary,
  ClaimType,
  Exposure,
  LoginResponse,
  MarketCode,
  Page,
  Policy,
  Problem,
  Role,
  Workload,
} from '../api/models';
import { MockClaim, MockUser, SEED_USERS, seedClaims, seedPolicies } from './mock-seed';

const PHRASES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
};
const STATUSES: ClaimStatus[] = ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_INFO', 'APPROVED', 'SETTLED', 'REJECTED'];
const OPEN: ClaimStatus[] = ['UNDER_REVIEW', 'AWAITING_INFO', 'APPROVED'];
const DAY = 86_400_000;
const IDLE_MS = 48 * 3_600_000;
const TOKEN_PREFIX = 'mock-token.';

type FieldError = { field: string; message: string };
type Body = Record<string, unknown>;

/** Thrown inside the mock; the interceptor turns it into an HttpErrorResponse carrying a Problem. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    detail: string,
    readonly errors?: FieldError[],
  ) {
    super(detail);
  }

  toProblem(instance: string): Problem {
    return {
      type: 'about:blank',
      title: PHRASES[this.status] ?? 'Error',
      status: this.status,
      detail: this.message,
      instance,
      ...(this.errors ? { errors: this.errors } : {}),
    };
  }
}

// Money helpers: the mock keeps amounts as 2-place decimal strings and only does integer-cent math.
const MONEY_RE = /^\d+(\.\d{1,2})?$/;
const normalizeMoney = (s: string): string => {
  const [i, f = ''] = s.split('.');
  return `${i}.${(f + '00').slice(0, 2)}`;
};
const toCents = (s: string): bigint => BigInt(normalizeMoney(s).replace('.', ''));
const fromCents = (c: bigint): string => `${c / 100n}.${(c % 100n).toString().padStart(2, '0')}`;

/** In-memory implementation of docs/API_CONTRACT.md §4 and §5. Mock use only. */
@Injectable({ providedIn: 'root' })
export class MockStore {
  private readonly users = SEED_USERS;
  private readonly policies = seedPolicies();
  private readonly claims: MockClaim[] = seedClaims();
  private readonly sequence: Record<string, number> = { SG: 2, HK: 2 };

  handle(req: HttpRequest<unknown>): HttpResponse<unknown> {
    const path = req.url.split('?')[0].replace(/^\/api\/v1/, '');
    const s = path.split('/').filter(Boolean);
    const body = (req.body ?? {}) as Body;
    const m = req.method;

    if (m === 'POST' && path === '/auth/login') {
      return this.ok(this.login(body));
    }
    const user = this.authenticate(req);

    if (m === 'GET' && path === '/me/policies') {
      this.requireRole(user, 'CLAIMANT');
      return this.ok(this.policiesFor(user));
    }
    if (s[0] === 'dashboard' && m === 'GET') {
      this.requireRole(user, 'OFFICER', 'MANAGER');
      if (s[1] === 'exposure') return this.ok(this.exposure(user));
      if (s[1] === 'workload') return this.ok(this.workload(user));
    }
    if (s[0] === 'claims') {
      const id = s[1];
      if (!id) {
        if (m === 'GET') return this.ok(this.list(user, req));
        if (m === 'POST') {
          const created = this.create(user, body);
          return new HttpResponse({
            status: 201,
            body: created,
            headers: new HttpHeaders({ Location: `/api/v1/claims/${created.id}` }),
          });
        }
      } else if (s.length === 2 && m === 'GET') {
        return this.ok(this.detail(this.find(user, id), user));
      } else if (s.length === 3) {
        const result = this.commandRoute(user, id, m, s[2], body);
        if (result) return result;
      } else if (s.length === 5 && m === 'POST' && s[2] === 'info-requests' && s[4] === 'response') {
        return this.ok(this.respondInfo(user, id, s[3], body));
      }
    }
    throw new ApiError(404, `No mock route for ${m} ${path}`);
  }

  // ---- routing of claim commands ----------------------------------------------------------

  private commandRoute(user: MockUser, id: string, method: string, action: string, body: Body): HttpResponse<unknown> | null {
    if (method === 'POST' && action === 'assign') return this.ok(this.assign(user, id, body));
    if (method === 'PUT' && action === 'reserve') return this.ok(this.setReserve(user, id, body));
    if (method === 'POST' && action === 'info-requests') {
      return new HttpResponse({ status: 201, body: this.requestInfo(user, id, body) });
    }
    if (method === 'POST' && action === 'approve') return this.ok(this.approve(user, id, body));
    if (method === 'POST' && action === 'settle') return this.ok(this.settle(user, id, body));
    if (method === 'POST' && action === 'reject') return this.ok(this.reject(user, id, body));
    return null;
  }

  // ---- auth ---------------------------------------------------------------------------------

  private login(body: Body): LoginResponse {
    const user = this.users.find((u) => u.email.toLowerCase() === String(body['email'] ?? '').toLowerCase());
    if (!user || body['password'] !== 'password') {
      throw new ApiError(401, 'Bad credentials.');
    }
    return {
      token: TOKEN_PREFIX + user.id,
      expiresAt: new Date(Date.now() + 8 * 3_600_000).toISOString(),
      user: { id: user.id, name: user.name, email: user.email, role: user.role, teamId: user.teamId, marketCode: user.marketCode },
    };
  }

  private authenticate(req: HttpRequest<unknown>): MockUser {
    const header = req.headers.get('Authorization') ?? '';
    const id = header.startsWith(`Bearer ${TOKEN_PREFIX}`) ? header.slice(`Bearer ${TOKEN_PREFIX}`.length) : null;
    const user = this.users.find((u) => u.id === id);
    if (!user) {
      throw new ApiError(401, 'Missing, invalid or expired token.');
    }
    return user;
  }

  private requireRole(user: MockUser, ...roles: Role[]): void {
    if (!roles.includes(user.role)) {
      throw new ApiError(403, `Role ${user.role} may not call this endpoint.`);
    }
  }

  // ---- queries ------------------------------------------------------------------------------

  private policiesFor(user: MockUser): Policy[] {
    // Only Alex has policies in the seed.
    return user.id === 'u-alex' ? this.policies.map((p) => ({ ...p })) : [];
  }

  private visible(user: MockUser): MockClaim[] {
    switch (user.role) {
      case 'CLAIMANT':
        return this.claims.filter((c) => c.claimantId === user.id);
      case 'OFFICER':
        return this.claims.filter((c) => c.teamId === user.teamId);
      default:
        return this.claims;
    }
  }

  private find(user: MockUser, id: string): MockClaim {
    const rec = this.visible(user).find((c) => c.claim.id === id);
    if (!rec) {
      throw new ApiError(404, 'Claim not found.');
    }
    return rec;
  }

  private list(user: MockUser, req: HttpRequest<unknown>): Page<ClaimSummary> {
    const status = req.params.get('status');
    const assignedTo = req.params.get('assignedTo');
    const market = req.params.get('market');
    const page = Number(req.params.get('page') ?? 0);
    const size = Number(req.params.get('size') ?? 20);

    const errors: FieldError[] = [];
    if (status && !STATUSES.includes(status as ClaimStatus)) errors.push({ field: 'status', message: 'unknown status' });
    if (assignedTo && assignedTo !== 'me' && assignedTo !== 'unassigned') errors.push({ field: 'assignedTo', message: 'must be me or unassigned' });
    if (!Number.isInteger(page) || page < 0) errors.push({ field: 'page', message: 'must be 0 or greater' });
    if (!Number.isInteger(size) || size < 1 || size > 100) errors.push({ field: 'size', message: 'must be between 1 and 100' });
    if (errors.length) throw new ApiError(400, 'Validation failed.', errors);

    const all = this.visible(user)
      .map((r) => r.claim)
      .filter((c) => !status || c.status === status)
      .filter((c) => !market || c.marketCode === market)
      .filter((c) => assignedTo !== 'me' || c.assignedOfficerId === user.id)
      .filter((c) => assignedTo !== 'unassigned' || c.assignedOfficerId === null)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return {
      content: all.slice(page * size, page * size + size).map((c) => this.summary(c)),
      page,
      size,
      totalElements: all.length,
      totalPages: Math.ceil(all.length / size),
    };
  }

  private summary(c: ClaimDetail): ClaimSummary {
    return {
      id: c.id, reference: c.reference, type: c.type, marketCode: c.marketCode, currency: c.currency,
      status: c.status, claimedAmount: c.claimedAmount, reserveAmount: c.reserveAmount,
      claimantName: c.claimantName, assignedOfficerId: c.assignedOfficerId, assignedOfficerName: c.assignedOfficerName,
      createdAt: c.createdAt, lastActivityAt: c.lastActivityAt, version: c.version,
    };
  }

  private detail(rec: MockClaim, user: MockUser): ClaimDetail {
    const c = rec.claim;
    return {
      ...structuredClone(c),
      allowedActions: this.allowedActions(user, rec),
    };
  }

  /** Contract §2 table. */
  private allowedActions(user: MockUser, rec: MockClaim): ClaimAction[] {
    const c = rec.claim;
    if (user.role === 'CLAIMANT') {
      return c.status === 'AWAITING_INFO' && rec.claimantId === user.id ? ['RESPOND_INFO'] : [];
    }
    if (c.status === 'SUBMITTED') {
      return user.role === 'MANAGER' || user.teamId === rec.teamId ? ['ASSIGN'] : [];
    }
    if (user.role !== 'OFFICER' || c.assignedOfficerId !== user.id) {
      return [];
    }
    switch (c.status) {
      case 'UNDER_REVIEW':
        return c.reserveAmount ? ['SET_RESERVE', 'REQUEST_INFO', 'APPROVE', 'REJECT'] : ['SET_RESERVE', 'REQUEST_INFO', 'REJECT'];
      case 'AWAITING_INFO':
        return ['SET_RESERVE'];
      case 'APPROVED':
        return ['SET_RESERVE', 'SETTLE'];
      default:
        return [];
    }
  }

  // ---- commands -----------------------------------------------------------------------------

  private create(user: MockUser, body: Body): ClaimDetail {
    this.requireRole(user, 'CLAIMANT');
    const errors: FieldError[] = [];
    const policyNumber = String(body['policyNumber'] ?? '');
    const type = body['type'] as ClaimType;
    const incidentDate = String(body['incidentDate'] ?? '');
    const location = String(body['incidentLocation'] ?? '').trim();
    const description = String(body['description'] ?? '').trim();
    const amount = this.moneyField(errors, 'claimedAmount', body['claimedAmount']);
    const today = new Date().toISOString().slice(0, 10);

    if (!policyNumber) errors.push({ field: 'policyNumber', message: 'must not be blank' });
    if (type !== 'MOTOR' && type !== 'PROPERTY') errors.push({ field: 'type', message: 'must be MOTOR or PROPERTY' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(incidentDate)) errors.push({ field: 'incidentDate', message: 'must be a date (YYYY-MM-DD)' });
    else if (incidentDate > today) errors.push({ field: 'incidentDate', message: 'must not be in the future' });
    if (location.length < 1 || location.length > 200) errors.push({ field: 'incidentLocation', message: 'size must be between 1 and 200' });
    if (description.length < 10 || description.length > 2000) errors.push({ field: 'description', message: 'size must be between 10 and 2000' });
    if (errors.length) throw new ApiError(400, 'Validation failed.', errors);

    const policy = this.policiesFor(user).find((p) => p.policyNumber === policyNumber);
    if (!policy) throw new ApiError(422, `Policy ${policyNumber} not found for this customer.`);
    if (policy.productType !== type) throw new ApiError(422, `Policy ${policyNumber} does not cover ${type} claims.`);
    if (incidentDate < policy.validFrom || incidentDate > policy.validTo) {
      throw new ApiError(422, `Incident date is outside the validity of policy ${policyNumber}.`);
    }
    if (toCents(amount) > toCents(policy.sumInsured)) {
      throw new ApiError(422, `Claimed amount exceeds the sum insured of ${policy.sumInsured} ${policy.currency}.`);
    }

    const market = policy.marketCode;
    const n = (this.sequence[market] = (this.sequence[market] ?? 0) + 1);
    const now = new Date().toISOString();
    const claim: ClaimDetail = {
      id: crypto.randomUUID(),
      reference: `CLM-${market}-${String(n).padStart(6, '0')}`,
      type, marketCode: market, currency: policy.currency, status: 'SUBMITTED',
      claimedAmount: normalizeMoney(amount), reserveAmount: null,
      claimantName: user.name, assignedOfficerId: null, assignedOfficerName: null,
      createdAt: now, lastActivityAt: now, version: 0,
      policyNumber, incidentDate, incidentLocation: location, description,
      settledAmount: null, rejectionReason: null,
      history: [{ fromStatus: null, toStatus: 'SUBMITTED', actorName: user.name, reason: null, at: now }],
      infoRequests: [], allowedActions: [],
    };
    const rec: MockClaim = { claim, claimantId: user.id, teamId: `team-${market.toLowerCase()}` };
    this.claims.push(rec);
    return this.detail(rec, user);
  }

  private assign(user: MockUser, id: string, body: Body): ClaimDetail {
    return this.command(user, id, 'ASSIGN', body, [], (rec) => {
      const officerId = body['officerId'];
      if (officerId === undefined && user.role === 'MANAGER') {
        throw new ApiError(422, 'A manager must name the officer to assign.');
      }
      const officer = officerId === undefined ? user : this.users.find((u) => u.id === officerId);
      if (!officer || officer.role !== 'OFFICER' || officer.teamId !== rec.teamId) {
        throw new ApiError(422, "The officer must belong to the claim's team.");
      }
      rec.claim.assignedOfficerId = officer.id;
      rec.claim.assignedOfficerName = officer.name;
      this.transition(rec, 'UNDER_REVIEW', user, null);
    });
  }

  private setReserve(user: MockUser, id: string, body: Body): ClaimDetail {
    const errors: FieldError[] = [];
    const amount = this.moneyField(errors, 'amount', body['amount']);
    return this.command(user, id, 'SET_RESERVE', body, errors, (rec) => {
      rec.claim.reserveAmount = normalizeMoney(amount);
    });
  }

  private requestInfo(user: MockUser, id: string, body: Body): ClaimDetail {
    const errors: FieldError[] = [];
    const question = this.textField(errors, 'question', body['question'], 5, 1000);
    return this.command(user, id, 'REQUEST_INFO', body, errors, (rec) => {
      rec.claim.infoRequests.push({
        id: crypto.randomUUID(), question, requestedByName: user.name,
        requestedAt: new Date().toISOString(), response: null, respondedAt: null,
      });
      this.transition(rec, 'AWAITING_INFO', user, question);
    });
  }

  private respondInfo(user: MockUser, id: string, requestId: string, body: Body): ClaimDetail {
    const errors: FieldError[] = [];
    const response = this.textField(errors, 'response', body['response'], 5, 1000);
    return this.command(user, id, 'RESPOND_INFO', body, errors, (rec) => {
      const request = rec.claim.infoRequests.find((r) => r.id === requestId);
      if (!request) throw new ApiError(404, 'Information request not found.');
      if (request.response !== null) throw new ApiError(409, 'This information request has already been answered.');
      request.response = response;
      request.respondedAt = new Date().toISOString();
      this.transition(rec, 'UNDER_REVIEW', user, null);
    });
  }

  private approve(user: MockUser, id: string, body: Body): ClaimDetail {
    return this.command(user, id, 'APPROVE', body, [], (rec) => this.transition(rec, 'APPROVED', user, null), (rec) => {
      if (rec.claim.status === 'UNDER_REVIEW' && !rec.claim.reserveAmount) {
        throw new ApiError(422, 'A reserve must be set before the claim can be approved.');
      }
    });
  }

  private settle(user: MockUser, id: string, body: Body): ClaimDetail {
    const errors: FieldError[] = [];
    const amount = this.moneyField(errors, 'settledAmount', body['settledAmount']);
    return this.command(user, id, 'SETTLE', body, errors, (rec) => {
      rec.claim.settledAmount = normalizeMoney(amount);
      this.transition(rec, 'SETTLED', user, null);
    });
  }

  private reject(user: MockUser, id: string, body: Body): ClaimDetail {
    const errors: FieldError[] = [];
    const reason = this.textField(errors, 'reason', body['reason'], 5, 500);
    return this.command(user, id, 'REJECT', body, errors, (rec) => {
      rec.claim.rejectionReason = reason;
      this.transition(rec, 'REJECTED', user, reason);
    });
  }

  private static readonly ROLES: Record<ClaimAction, Role[]> = {
    ASSIGN: ['OFFICER', 'MANAGER'],
    SET_RESERVE: ['OFFICER'],
    REQUEST_INFO: ['OFFICER'],
    RESPOND_INFO: ['CLAIMANT'],
    APPROVE: ['OFFICER'],
    SETTLE: ['OFFICER'],
    REJECT: ['OFFICER'],
  };

  /** Order of checks: 403 role, 404 visibility, 400 validation, 409 version, 409 state, 422 business rule. */
  private command(
    user: MockUser,
    id: string,
    action: ClaimAction,
    body: Body,
    fieldErrors: FieldError[],
    apply: (rec: MockClaim) => void,
    preCheck?: (rec: MockClaim) => void,
  ): ClaimDetail {
    this.requireRole(user, ...MockStore.ROLES[action]);
    const rec = this.find(user, id);

    const expected = body['expectedVersion'];
    if (!Number.isInteger(expected)) fieldErrors.push({ field: 'expectedVersion', message: 'must be a number' });
    if (fieldErrors.length) throw new ApiError(400, 'Validation failed.', fieldErrors);

    if (expected !== rec.claim.version) {
      throw new ApiError(409, `The claim was changed by someone else (you have version ${String(expected)}, current is ${rec.claim.version}). It has been reloaded.`);
    }
    if (!this.allowedActions(user, rec).includes(action)) {
      preCheck?.(rec);
      throw new ApiError(409, `${action} is not allowed while the claim is ${rec.claim.status}.`);
    }
    apply(rec);
    rec.claim.version += 1;
    rec.claim.lastActivityAt = new Date().toISOString();
    return this.detail(rec, user);
  }

  private transition(rec: MockClaim, to: ClaimStatus, actor: MockUser, reason: string | null): void {
    rec.claim.history.push({ fromStatus: rec.claim.status, toStatus: to, actorName: actor.name, reason, at: new Date().toISOString() });
    rec.claim.status = to;
  }

  // ---- field validation helpers -----------------------------------------------------------

  private textField(errors: FieldError[], field: string, value: unknown, min: number, max: number): string {
    const text = typeof value === 'string' ? value.trim() : '';
    if (text.length < min || text.length > max) errors.push({ field, message: `size must be between ${min} and ${max}` });
    return text;
  }

  private moneyField(errors: FieldError[], field: string, value: unknown): string {
    const text = typeof value === 'string' ? value : '';
    if (!MONEY_RE.test(text) || toCents(text) <= 0n) {
      errors.push({ field, message: 'must be a positive amount with at most 2 decimal places' });
      return '0.00';
    }
    return text;
  }

  // ---- reporting (§5) ---------------------------------------------------------------------

  private exposure(user: MockUser): Exposure {
    const scope = this.visible(user);
    const markets: MarketCode[] =
      user.role === 'OFFICER' ? [user.marketCode as MarketCode] : [...new Set(this.claims.map((r) => r.claim.marketCode))];

    const byMarket = markets.map((marketCode) => {
      const open = scope.map((r) => r.claim).filter((c) => c.marketCode === marketCode && OPEN.includes(c.status));
      const outstanding = open.reduce((sum, c) => sum + toCents(c.reserveAmount ?? c.claimedAmount), 0n);
      const currency = this.claims.find((r) => r.claim.marketCode === marketCode)?.claim.currency ?? '';
      return { marketCode, currency, openCount: open.length, outstanding: fromCents(outstanding) };
    });
    const byStatus = STATUSES.map((status) => ({ status, count: scope.filter((r) => r.claim.status === status).length }));
    return { asOf: new Date().toISOString(), byMarket, byStatus };
  }

  private workload(user: MockUser): Workload {
    const now = Date.now();
    const officers = this.users
      .filter((u) => u.role === 'OFFICER' && (user.role === 'MANAGER' || u.teamId === user.teamId))
      .map((o) => {
        const open = this.claims.map((r) => r.claim).filter((c) => c.assignedOfficerId === o.id && OPEN.includes(c.status));
        const ages = open.map((c) => Math.floor((now - Date.parse(c.createdAt)) / DAY));
        return {
          officerId: o.id, officerName: o.name, teamId: o.teamId as string, marketCode: o.marketCode as MarketCode,
          openCount: open.length,
          awaitingInfoCount: open.filter((c) => c.status === 'AWAITING_INFO').length,
          oldestOpenDays: ages.length ? Math.max(...ages) : null,
          idleCount: open.filter((c) => now - Date.parse(c.lastActivityAt) > IDLE_MS).length,
        };
      });
    return { asOf: new Date().toISOString(), officers };
  }

  private ok<T>(body: T): HttpResponse<T> {
    return new HttpResponse({ status: 200, body });
  }
}
