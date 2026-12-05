import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { roleGuard } from './core/auth/role.guard';

/** "/" goes to the user's home, or to login when signed out. */
const homeRedirect: CanActivateFn = () => {
  const auth = inject(AuthService);
  const user = auth.user();
  return inject(Router).createUrlTree([user ? auth.homeFor(user.role) : '/login']);
};

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/login/login/login').then((m) => m.Login), title: 'Sign in' },
  {
    path: '',
    loadComponent: () => import('./shell/app-shell/app-shell').then((m) => m.AppShell),
    canActivate: [roleGuard('CLAIMANT', 'OFFICER', 'MANAGER')],
    children: [
      { path: '', pathMatch: 'full', canActivate: [homeRedirect], children: [] },
      {
        path: 'claimant',
        canActivate: [roleGuard('CLAIMANT')],
        loadChildren: () => import('./features/claimant/claimant.routes').then((m) => m.CLAIMANT_ROUTES),
      },
      {
        path: 'staff',
        canActivate: [roleGuard('OFFICER', 'MANAGER')],
        loadChildren: () => import('./features/staff/staff.routes').then((m) => m.STAFF_ROUTES),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
