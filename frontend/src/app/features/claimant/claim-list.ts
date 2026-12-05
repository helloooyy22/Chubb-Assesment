import { rxResource } from '@angular/core/rxjs-interop';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { ClaimsApi } from '../../core/api/claims-api';
import { parseProblem } from '../../core/errors/problem';
import { MoneyPipe } from '../../shared/money-pipe';
import { StatusChip } from '../../shared/status-chip';
import { TimeAgoPipe } from '../../shared/time-ago-pipe';

@Component({
  selector: 'app-claim-list',
  imports: [MatTableModule, MatButtonModule, MatProgressBarModule, RouterLink, StatusChip, MoneyPipe, TimeAgoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <h1>My claims</h1>
      <a mat-flat-button routerLink="/claimant/new">Report an incident</a>
    </div>

    @if (claims.isLoading()) {
      <mat-progress-bar mode="indeterminate" aria-label="Loading claims" />
    }
    @if (claims.error(); as err) {
      <p class="error" role="alert">{{ message(err) }}</p>
    }

    @if (claims.hasValue()) {
      @if (claims.value().content.length === 0) {
        <div class="empty">
          <p>No claims yet</p>
          <a mat-flat-button routerLink="/claimant/new">Report an incident</a>
        </div>
      } @else {
        <table mat-table [dataSource]="claims.value().content">
          <ng-container matColumnDef="reference">
            <th mat-header-cell *matHeaderCellDef>Reference</th>
            <td mat-cell *matCellDef="let c"><a [routerLink]="['/claimant/claims', c.id]">{{ c.reference }}</a></td>
          </ng-container>
          <ng-container matColumnDef="type">
            <th mat-header-cell *matHeaderCellDef>Type</th>
            <td mat-cell *matCellDef="let c">{{ c.type }}</td>
          </ng-container>
          <ng-container matColumnDef="status">
            <th mat-header-cell *matHeaderCellDef>Status</th>
            <td mat-cell *matCellDef="let c"><app-status-chip [status]="c.status" /></td>
          </ng-container>
          <ng-container matColumnDef="claimedAmount">
            <th mat-header-cell *matHeaderCellDef>Claimed</th>
            <td mat-cell *matCellDef="let c">{{ c.claimedAmount | money: c.currency }}</td>
          </ng-container>
          <ng-container matColumnDef="lastActivityAt">
            <th mat-header-cell *matHeaderCellDef>Last update</th>
            <td mat-cell *matCellDef="let c">{{ c.lastActivityAt | timeAgo }}</td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table>
      }
    }
  `,
  styles: `
    .head { display: flex; align-items: center; justify-content: space-between; }
    table { width: 100%; }
    .empty { text-align: center; padding: 48px 0; }
    .error { color: var(--mat-sys-error); }
  `,
})
export class ClaimList {
  private readonly api = inject(ClaimsApi);

  protected readonly columns = ['reference', 'type', 'status', 'claimedAmount', 'lastActivityAt'];
  protected readonly claims = rxResource({ stream: () => this.api.listClaims({ size: 100 }) });

  protected message(err: unknown): string {
    return parseProblem(err).detail;
  }
}
