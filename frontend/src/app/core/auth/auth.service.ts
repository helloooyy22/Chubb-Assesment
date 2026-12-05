import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { ClaimsApi } from '../api/claims-api';
import { LoginResponse, Role, UserInfo } from '../api/models';

const STORAGE_KEY = 'claims.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ClaimsApi);
  private readonly router = inject(Router);

  private readonly _user = signal<UserInfo | null>(null);
  private readonly _token = signal<string | null>(null);

  readonly user = this._user.asReadonly();
  readonly token = this._token.asReadonly();
  readonly isLoggedIn = computed(() => this._user() !== null);

  constructor() {
    this.restore();
  }

  login(email: string, password: string): Observable<LoginResponse> {
    return this.api.login({ email, password }).pipe(
      tap((res) => {
        this._user.set(res.user);
        this._token.set(res.token);
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(res));
      }),
    );
  }

  logout(): void {
    this._user.set(null);
    this._token.set(null);
    sessionStorage.removeItem(STORAGE_KEY);
  }

  isRole(...roles: Role[]): boolean {
    const user = this._user();
    return user !== null && roles.includes(user.role);
  }

  /** Landing route for a role. */
  homeFor(role: Role): string {
    return role === 'CLAIMANT' ? '/claimant' : '/staff';
  }

  /** Logs out and goes to the login page (used by the interceptor and the shell). */
  logoutAndRedirect(): void {
    this.logout();
    void this.router.navigateByUrl('/login');
  }

  private restore(): void {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return;
    }
    try {
      const saved = JSON.parse(raw) as LoginResponse;
      if (new Date(saved.expiresAt).getTime() > Date.now()) {
        this._user.set(saved.user);
        this._token.set(saved.token);
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }
}
