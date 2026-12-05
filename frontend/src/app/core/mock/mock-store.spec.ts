import { HttpHeaders, HttpRequest, HttpResponse } from '@angular/common/http';
import { ClaimDetail, LoginResponse, Page, ClaimSummary } from '../api/models';
import { ApiError, MockStore } from './mock-store';

describe('MockStore (contract conformance)', () => {
  let store: MockStore;

  const call = <T>(method: string, url: string, token: string | null, body?: unknown): T => {
    const headers = token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
    const res = store.handle(new HttpRequest(method, url, body ?? null, { headers })) as HttpResponse<T>;
    return res.body as T;
  };
  const login = (email: string) => call<LoginResponse>('POST', '/api/v1/auth/login', null, { email, password: 'password' }).token;

  beforeEach(() => (store = new MockStore()));

  it('scopes claims by role', () => {
    const alex = call<Page<ClaimSummary>>('GET', '/api/v1/claims', login('alex.claimant@example.com'));
    const priya = call<Page<ClaimSummary>>('GET', '/api/v1/claims', login('priya.sg@example.com'));
    const maria = call<Page<ClaimSummary>>('GET', '/api/v1/claims', login('maria.manager@example.com'));
    expect(alex.totalElements).toBe(4);
    expect(priya.content.every((c) => c.marketCode === 'SG')).toBe(true);
    expect(maria.totalElements).toBe(4);
  });

  it('rejects an invalid approve with a 409 Problem', () => {
    const token = login('priya.sg@example.com');
    const submitted = call<Page<ClaimSummary>>('GET', '/api/v1/claims?status=SUBMITTED', token).content[0];
    expect(() => call('POST', `/api/v1/claims/${submitted.id}/approve`, token, { expectedVersion: submitted.version }))
      .toThrowError(ApiError);
    try {
      call('POST', `/api/v1/claims/${submitted.id}/approve`, token, { expectedVersion: submitted.version });
    } catch (e) {
      expect((e as ApiError).status).toBe(409);
    }
  });

  it('walks the happy path with version checks', () => {
    const token = login('priya.sg@example.com');
    const id = '11111111-1111-4111-8111-000000000001';
    let claim = call<ClaimDetail>('GET', `/api/v1/claims/${id}`, token);
    expect(claim.allowedActions).toEqual(['ASSIGN']);

    claim = call<ClaimDetail>('POST', `/api/v1/claims/${id}/assign`, token, { expectedVersion: claim.version });
    expect(claim.status).toBe('UNDER_REVIEW');
    expect(claim.allowedActions).not.toContain('APPROVE');

    expect(() => call('PUT', `/api/v1/claims/${id}/reserve`, token, { amount: '4000', expectedVersion: 0 })).toThrowError(ApiError);
    claim = call<ClaimDetail>('PUT', `/api/v1/claims/${id}/reserve`, token, { amount: '4000', expectedVersion: claim.version });
    expect(claim.reserveAmount).toBe('4000.00');
    expect(claim.allowedActions).toContain('APPROVE');

    claim = call<ClaimDetail>('POST', `/api/v1/claims/${id}/approve`, token, { expectedVersion: claim.version });
    claim = call<ClaimDetail>('POST', `/api/v1/claims/${id}/settle`, token, { settledAmount: '3900.00', expectedVersion: claim.version });
    expect(claim.status).toBe('SETTLED');
    expect(claim.allowedActions).toEqual([]);
  });

  it('computes exposure per market without cross-currency totals', () => {
    const maria = call<{ byMarket: { marketCode: string; currency: string }[] }>('GET', '/api/v1/dashboard/exposure', login('maria.manager@example.com'));
    expect(maria.byMarket.map((m) => `${m.marketCode}/${m.currency}`).sort()).toEqual(['HK/HKD', 'SG/SGD']);
    const priya = call<{ byMarket: { marketCode: string }[] }>('GET', '/api/v1/dashboard/exposure', login('priya.sg@example.com'));
    expect(priya.byMarket.map((m) => m.marketCode)).toEqual(['SG']);
  });
});
