import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-toolbar color="primary">
      <a class="brand" [routerLink]="'/'">Claims Platform</a>
      @if (auth.isRole('OFFICER', 'MANAGER')) {
        <nav aria-label="Main">
          <a mat-button routerLink="/staff" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Work queue</a>
          <a mat-button routerLink="/staff/dashboard" routerLinkActive="active">Dashboard</a>
        </nav>
      }
      <span class="spacer"></span>
      @if (auth.user(); as user) {
        <span class="who">{{ user.name }} ({{ user.role }})</span>
        <button mat-button type="button" (click)="auth.logoutAndRedirect()">Log out</button>
      }
    </mat-toolbar>
    <main><router-outlet /></main>
  `,
  styles: `
    .brand { color: inherit; text-decoration: none; font-weight: 500; margin-right: 16px; }
    nav { display: flex; gap: 4px; }
    .active { background: color-mix(in srgb, currentColor 16%, transparent); }
    .spacer { flex: 1; }
    .who { margin-right: 8px; }
    main { padding: 24px; max-width: 1200px; margin: 0 auto; }
  `,
})
export class AppShell {
  protected readonly auth = inject(AuthService);
}
