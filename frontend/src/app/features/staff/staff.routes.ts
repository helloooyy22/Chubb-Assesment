import { Routes } from '@angular/router';

export const STAFF_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./work-queue').then((m) => m.WorkQueue), title: 'Work queue' },
];
