import { Routes } from '@angular/router';

export const CLAIMANT_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./claim-list').then((m) => m.ClaimList), title: 'My claims' },
];
