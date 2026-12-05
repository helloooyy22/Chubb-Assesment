import { Routes } from '@angular/router';

export const STAFF_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./work-queue').then((m) => m.WorkQueue), title: 'Work queue' },
  { path: 'dashboard', loadComponent: () => import('./dashboard').then((m) => m.Dashboard), title: 'Team dashboard' },
  { path: 'claims/:id', loadComponent: () => import('./staff-claim-detail').then((m) => m.StaffClaimDetail), title: 'Claim' },
];
