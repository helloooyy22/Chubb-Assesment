import { Role } from '../../core/api/models';

/** Demo-only: the seeded users of contract §7 (password for all: "password"). */
export const DEMO_PASSWORD = 'password';
export const DEMO_USERS: { name: string; email: string; role: Role }[] = [
  { name: 'Alex Tan', email: 'alex.claimant@example.com', role: 'CLAIMANT' },
  { name: 'Priya Nair', email: 'priya.sg@example.com', role: 'OFFICER' },
  { name: 'Daniel Lim', email: 'daniel.sg@example.com', role: 'OFFICER' },
  { name: 'Grace Wong', email: 'grace.hk@example.com', role: 'OFFICER' },
  { name: 'Kenneth Cheung', email: 'kenneth.hk@example.com', role: 'OFFICER' },
  { name: 'Maria Santos', email: 'maria.manager@example.com', role: 'MANAGER' },
];
