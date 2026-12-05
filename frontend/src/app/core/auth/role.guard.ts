import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Role } from '../api/models';
import { AuthService } from './auth.service';

/** Allows the route only for the given roles; otherwise redirects to /login or to the user's own home. */
export const roleGuard =
  (...roles: Role[]): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const user = auth.user();
    if (!user) {
      return router.createUrlTree(['/login']);
    }
    return roles.includes(user.role) ? true : router.createUrlTree([auth.homeFor(user.role)]);
  };
