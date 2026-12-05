// Mirrors docs/API_CONTRACT.md §1-§3 and §5-§6 verbatim. Do not add fields here.

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export type Role = 'CLAIMANT' | 'OFFICER' | 'MANAGER';
export type ClaimType = 'MOTOR' | 'PROPERTY';
export type ClaimStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'AWAITING_INFO'
  | 'APPROVED'
  | 'SETTLED'
  | 'REJECTED';
export type ClaimAction =
  | 'ASSIGN'
  | 'SET_RESERVE'
  | 'REQUEST_INFO'
  | 'RESPOND_INFO'
  | 'APPROVE'
  | 'SETTLE'
  | 'REJECT';
export type MarketCode = 'SG' | 'HK' | 'AU' | 'MY' | 'TH' | 'ID';

export interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: Role;
  teamId: string | null;
  marketCode: MarketCode | null;
}
export interface LoginRequest {
  email: string;
  password: string;
}
export interface LoginResponse {
  token: string;
  expiresAt: string;
  user: UserInfo;
}

export interface Policy {
  policyNumber: string;
  productType: ClaimType;
  marketCode: MarketCode;
  currency: string;
  sumInsured: string;
  validFrom: string;
  validTo: string;
  active: boolean;
}

export interface ClaimSummary {
  id: string;
  reference: string;
  type: ClaimType;
  marketCode: MarketCode;
  currency: string;
  status: ClaimStatus;
  claimedAmount: string;
  reserveAmount: string | null;
  claimantName: string;
  assignedOfficerId: string | null;
  assignedOfficerName: string | null;
  createdAt: string;
  lastActivityAt: string;
  version: number;
}

export interface HistoryEntry {
  fromStatus: ClaimStatus | null;
  toStatus: ClaimStatus;
  actorName: string;
  reason: string | null;
  at: string;
}
export interface InfoRequest {
  id: string;
  question: string;
  requestedByName: string;
  requestedAt: string;
  response: string | null;
  respondedAt: string | null;
}

export interface ClaimDetail extends ClaimSummary {
  policyNumber: string;
  incidentDate: string;
  incidentLocation: string;
  description: string;
  settledAmount: string | null;
  rejectionReason: string | null;
  history: HistoryEntry[];
  infoRequests: InfoRequest[];
  allowedActions: ClaimAction[];
}

// §4 request bodies
export interface CreateClaimRequest {
  policyNumber: string;
  type: ClaimType;
  incidentDate: string;
  incidentLocation: string;
  description: string;
  claimedAmount: string;
}
export interface AssignRequest {
  officerId?: string;
  expectedVersion: number;
}
export interface ReserveRequest {
  amount: string;
  expectedVersion: number;
}
export interface InfoRequestCreate {
  question: string;
  expectedVersion: number;
}
export interface InfoResponseRequest {
  response: string;
  expectedVersion: number;
}
export interface ApproveRequest {
  expectedVersion: number;
}
export interface SettleRequest {
  settledAmount: string;
  expectedVersion: number;
}
export interface RejectRequest {
  reason: string;
  expectedVersion: number;
}

// §4 list query
export interface ClaimListQuery {
  status?: ClaimStatus;
  assignedTo?: 'me' | 'unassigned';
  market?: MarketCode;
  page?: number;
  size?: number;
}

// §5
export interface Exposure {
  asOf: string;
  byMarket: {
    marketCode: MarketCode;
    currency: string;
    openCount: number;
    outstanding: string;
  }[];
  byStatus: { status: ClaimStatus; count: number }[];
}
export interface Workload {
  asOf: string;
  officers: {
    officerId: string;
    officerName: string;
    teamId: string;
    marketCode: MarketCode;
    openCount: number;
    awaitingInfoCount: number;
    oldestOpenDays: number | null;
    idleCount: number;
  }[];
}

// §6
export interface Problem {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  errors?: { field: string; message: string }[];
}
