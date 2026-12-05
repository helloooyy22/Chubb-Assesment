import { ClaimDetail, MarketCode, Policy, Role } from '../api/models';

/** Internal mock-only shapes. They never leave the mock backend. */
export interface MockUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  teamId: string | null;
  marketCode: MarketCode | null;
}

export interface MockClaim {
  claim: ClaimDetail; // allowedActions is recomputed per caller on every response
  claimantId: string;
  teamId: string;
}

// Contract §7. Password for everyone is "password".
export const SEED_USERS: MockUser[] = [
  { id: 'u-alex', name: 'Alex Tan', email: 'alex.claimant@example.com', role: 'CLAIMANT', teamId: null, marketCode: null },
  { id: 'u-priya', name: 'Priya Nair', email: 'priya.sg@example.com', role: 'OFFICER', teamId: 'team-sg', marketCode: 'SG' },
  { id: 'u-daniel', name: 'Daniel Lim', email: 'daniel.sg@example.com', role: 'OFFICER', teamId: 'team-sg', marketCode: 'SG' },
  { id: 'u-grace', name: 'Grace Wong', email: 'grace.hk@example.com', role: 'OFFICER', teamId: 'team-hk', marketCode: 'HK' },
  { id: 'u-kenneth', name: 'Kenneth Cheung', email: 'kenneth.hk@example.com', role: 'OFFICER', teamId: 'team-hk', marketCode: 'HK' },
  { id: 'u-maria', name: 'Maria Santos', email: 'maria.manager@example.com', role: 'MANAGER', teamId: null, marketCode: null },
];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function seedPolicies(today = new Date()): Policy[] {
  const y = today.getFullYear();
  const active = { validFrom: `${y - 1}-01-01`, validTo: `${y + 1}-12-31`, active: true };
  return [
    { policyNumber: 'POL-SG-M-1001', productType: 'MOTOR', marketCode: 'SG', currency: 'SGD', sumInsured: '100000.00', ...active },
    { policyNumber: 'POL-SG-P-1002', productType: 'PROPERTY', marketCode: 'SG', currency: 'SGD', sumInsured: '500000.00', ...active },
    { policyNumber: 'POL-HK-M-2001', productType: 'MOTOR', marketCode: 'HK', currency: 'HKD', sumInsured: '800000.00', ...active },
    {
      policyNumber: 'POL-HK-P-2002', productType: 'PROPERTY', marketCode: 'HK', currency: 'HKD', sumInsured: '3000000.00',
      validFrom: `${y - 2}-01-01`, validTo: `${y - 1}-12-31`, active: false,
    },
  ];
}

/** The 4 claims of the backend seed (SUBMITTED, UNDER_REVIEW, AWAITING_INFO, SETTLED). */
export function seedClaims(now = Date.now()): MockClaim[] {
  const at = (msAgo: number) => new Date(now - msAgo).toISOString();
  const base = {
    claimantName: 'Alex Tan',
    reserveAmount: null,
    assignedOfficerId: null,
    assignedOfficerName: null,
    settledAmount: null,
    rejectionReason: null,
    infoRequests: [],
    allowedActions: [],
    version: 0,
  } satisfies Partial<ClaimDetail>;

  return [
    {
      claimantId: 'u-alex',
      teamId: 'team-sg',
      claim: {
        ...base,
        id: '11111111-1111-4111-8111-000000000001',
        reference: 'CLM-SG-000001',
        type: 'MOTOR', marketCode: 'SG', currency: 'SGD', status: 'SUBMITTED',
        claimedAmount: '4500.00',
        createdAt: at(1 * DAY), lastActivityAt: at(1 * DAY),
        policyNumber: 'POL-SG-M-1001', incidentDate: at(2 * DAY).slice(0, 10),
        incidentLocation: 'PIE near Tuas exit', description: 'Rear-ended at a traffic light, bumper and boot damaged.',
        history: [{ fromStatus: null, toStatus: 'SUBMITTED', actorName: 'Alex Tan', reason: null, at: at(1 * DAY) }],
      },
    },
    {
      claimantId: 'u-alex',
      teamId: 'team-sg',
      claim: {
        ...base,
        id: '11111111-1111-4111-8111-000000000002',
        reference: 'CLM-SG-000002',
        type: 'PROPERTY', marketCode: 'SG', currency: 'SGD', status: 'UNDER_REVIEW',
        claimedAmount: '15000.00', reserveAmount: '12000.00',
        assignedOfficerId: 'u-priya', assignedOfficerName: 'Priya Nair',
        createdAt: at(5 * DAY), lastActivityAt: at(3 * DAY), version: 2,
        policyNumber: 'POL-SG-P-1002', incidentDate: at(6 * DAY).slice(0, 10),
        incidentLocation: 'Bedok apartment', description: 'Water leak from the upstairs unit damaged the living room ceiling and flooring.',
        history: [
          { fromStatus: null, toStatus: 'SUBMITTED', actorName: 'Alex Tan', reason: null, at: at(5 * DAY) },
          { fromStatus: 'SUBMITTED', toStatus: 'UNDER_REVIEW', actorName: 'Priya Nair', reason: null, at: at(4 * DAY) },
        ],
      },
    },
    {
      claimantId: 'u-alex',
      teamId: 'team-hk',
      claim: {
        ...base,
        id: '11111111-1111-4111-8111-000000000003',
        reference: 'CLM-HK-000001',
        type: 'MOTOR', marketCode: 'HK', currency: 'HKD', status: 'AWAITING_INFO',
        claimedAmount: '30000.00', reserveAmount: '25000.00',
        assignedOfficerId: 'u-grace', assignedOfficerName: 'Grace Wong',
        createdAt: at(4 * DAY), lastActivityAt: at(1 * DAY), version: 3,
        policyNumber: 'POL-HK-M-2001', incidentDate: at(5 * DAY).slice(0, 10),
        incidentLocation: 'Tuen Mun Road', description: 'Side-swiped by a lorry while changing lanes; door and mirror damaged.',
        history: [
          { fromStatus: null, toStatus: 'SUBMITTED', actorName: 'Alex Tan', reason: null, at: at(4 * DAY) },
          { fromStatus: 'SUBMITTED', toStatus: 'UNDER_REVIEW', actorName: 'Grace Wong', reason: null, at: at(3 * DAY) },
          { fromStatus: 'UNDER_REVIEW', toStatus: 'AWAITING_INFO', actorName: 'Grace Wong', reason: 'Please provide the police report number.', at: at(1 * DAY) },
        ],
        infoRequests: [
          { id: '22222222-2222-4222-8222-000000000001', question: 'Please provide the police report number.', requestedByName: 'Grace Wong', requestedAt: at(1 * DAY), response: null, respondedAt: null },
        ],
      },
    },
    {
      claimantId: 'u-alex',
      teamId: 'team-hk',
      claim: {
        ...base,
        id: '11111111-1111-4111-8111-000000000004',
        reference: 'CLM-HK-000002',
        type: 'PROPERTY', marketCode: 'HK', currency: 'HKD', status: 'SETTLED',
        claimedAmount: '20000.00', reserveAmount: '18000.00', settledAmount: '17500.00',
        assignedOfficerId: 'u-grace', assignedOfficerName: 'Grace Wong',
        createdAt: at(30 * DAY), lastActivityAt: at(20 * DAY), version: 4,
        policyNumber: 'POL-HK-P-2002', incidentDate: at(31 * DAY).slice(0, 10),
        incidentLocation: 'Kowloon flat', description: 'Typhoon damaged the balcony window and the interior furnishings.',
        history: [
          { fromStatus: null, toStatus: 'SUBMITTED', actorName: 'Alex Tan', reason: null, at: at(30 * DAY) },
          { fromStatus: 'SUBMITTED', toStatus: 'UNDER_REVIEW', actorName: 'Grace Wong', reason: null, at: at(28 * DAY) },
          { fromStatus: 'UNDER_REVIEW', toStatus: 'APPROVED', actorName: 'Grace Wong', reason: null, at: at(24 * DAY) },
          { fromStatus: 'APPROVED', toStatus: 'SETTLED', actorName: 'Grace Wong', reason: null, at: at(20 * DAY) },
        ],
      },
    },
  ];
}
