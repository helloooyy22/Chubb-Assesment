import { ClaimDetail, ClaimSummary } from '../core/api/models';

/** Test data builders shared by component specs. */
export function claimSummary(overrides: Partial<ClaimSummary> = {}): ClaimSummary {
  const now = new Date().toISOString();
  return {
    id: 'c-1',
    reference: 'CLM-SG-000001',
    type: 'MOTOR',
    marketCode: 'SG',
    currency: 'SGD',
    status: 'UNDER_REVIEW',
    claimedAmount: '4200.00',
    reserveAmount: null,
    claimantName: 'Alex Tan',
    assignedOfficerId: 'o-1',
    assignedOfficerName: 'Priya Nair',
    createdAt: now,
    lastActivityAt: now,
    version: 1,
    ...overrides,
  };
}

export function claimDetail(overrides: Partial<ClaimDetail> = {}): ClaimDetail {
  const now = new Date().toISOString();
  return {
    ...claimSummary(),
    policyNumber: 'POL-SG-M-1001',
    incidentDate: '2026-12-01',
    incidentLocation: 'Orchard Road',
    description: 'Rear-ended at a traffic light.',
    settledAmount: null,
    rejectionReason: null,
    history: [{ fromStatus: null, toStatus: 'SUBMITTED', actorName: 'Alex Tan', reason: null, at: now }],
    infoRequests: [],
    allowedActions: [],
    ...overrides,
  };
}

/** Lets timers scheduled with 0 ms (e.g. timer(0, n)) fire. */
export const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
