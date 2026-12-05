import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApproveRequest,
  AssignRequest,
  ClaimDetail,
  ClaimListQuery,
  ClaimSummary,
  CreateClaimRequest,
  InfoRequestCreate,
  InfoResponseRequest,
  LoginRequest,
  LoginResponse,
  Page,
  Policy,
  RejectRequest,
  ReserveRequest,
  SettleRequest,
} from './models';

const BASE = '/api/v1';

/** Thin typed wrapper over claims-service (contract §4). No logic. */
@Injectable({ providedIn: 'root' })
export class ClaimsApi {
  private readonly http = inject(HttpClient);

  login(body: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${BASE}/auth/login`, body);
  }

  myPolicies(): Observable<Policy[]> {
    return this.http.get<Policy[]>(`${BASE}/me/policies`);
  }

  createClaim(body: CreateClaimRequest): Observable<ClaimDetail> {
    return this.http.post<ClaimDetail>(`${BASE}/claims`, body);
  }

  listClaims(query: ClaimListQuery = {}): Observable<Page<ClaimSummary>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<Page<ClaimSummary>>(`${BASE}/claims`, { params });
  }

  getClaim(id: string): Observable<ClaimDetail> {
    return this.http.get<ClaimDetail>(`${BASE}/claims/${id}`);
  }

  assign(id: string, body: AssignRequest): Observable<ClaimDetail> {
    return this.http.post<ClaimDetail>(`${BASE}/claims/${id}/assign`, body);
  }

  setReserve(id: string, body: ReserveRequest): Observable<ClaimDetail> {
    return this.http.put<ClaimDetail>(`${BASE}/claims/${id}/reserve`, body);
  }

  requestInfo(id: string, body: InfoRequestCreate): Observable<ClaimDetail> {
    return this.http.post<ClaimDetail>(`${BASE}/claims/${id}/info-requests`, body);
  }

  respondInfo(id: string, requestId: string, body: InfoResponseRequest): Observable<ClaimDetail> {
    return this.http.post<ClaimDetail>(
      `${BASE}/claims/${id}/info-requests/${requestId}/response`,
      body,
    );
  }

  approve(id: string, body: ApproveRequest): Observable<ClaimDetail> {
    return this.http.post<ClaimDetail>(`${BASE}/claims/${id}/approve`, body);
  }

  settle(id: string, body: SettleRequest): Observable<ClaimDetail> {
    return this.http.post<ClaimDetail>(`${BASE}/claims/${id}/settle`, body);
  }

  reject(id: string, body: RejectRequest): Observable<ClaimDetail> {
    return this.http.post<ClaimDetail>(`${BASE}/claims/${id}/reject`, body);
  }
}
