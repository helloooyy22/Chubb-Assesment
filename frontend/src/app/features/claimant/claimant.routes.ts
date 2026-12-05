import { Routes } from '@angular/router';

export const CLAIMANT_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./claim-list/claim-list').then((m) => m.ClaimList), title: 'My claims' },
  { path: 'new', loadComponent: () => import('./claim-new/claim-new').then((m) => m.ClaimNew), title: 'Report an incident' },
  { path: 'claims/:id', loadComponent: () => import('./claim-detail/claim-detail').then((m) => m.ClaimDetailPage), title: 'Claim' },
];
