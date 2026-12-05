import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { ReportingApi } from '../../core/api/reporting-api';
import { parseProblem } from '../../core/errors/problem';
import { MoneyPipe } from '../../shared/money-pipe';
import { StatusChip } from '../../shared/status-chip';

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, MatCardModule, MatButtonModule, MatTableModule, MatProgressBarModule, MoneyPipe, StatusChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <h1>Team dashboard</h1>
      <div class="refresh">
        @if (exposure.hasValue()) {
          <span>As of <time [attr.datetime]="exposure.value().asOf">{{ exposure.value().asOf | date: 'mediumTime' }}</time></span>
        }
        <button mat-stroked-button type="button" (click)="refresh()">Refresh</button>
      </div>
    </div>
    <p class="note">Figures can lag a couple of seconds behind the work queue (eventual consistency).</p>

    @if (exposure.isLoading() || workload.isLoading()) {
      <mat-progress-bar mode="indeterminate" aria-label="Loading dashboard" />
    }
    @if (exposure.error() ?? workload.error(); as err) {
      <p class="error" role="alert">{{ message(err) }}</p>
    }

    @if (exposure.hasValue()) {
      @let e = exposure.value();
      <h2>Exposure</h2>
      <div class="cards">
        @for (m of e.byMarket; track m.marketCode + m.currency) {
          <mat-card appearance="outlined">
            <mat-card-header>
              <mat-card-title>{{ m.marketCode }} ({{ m.currency }})</mat-card-title>
              <mat-card-subtitle>Outstanding</mat-card-subtitle>
            </mat-card-header>
            <mat-card-content>
              <p class="amount">{{ m.outstanding | money: m.currency }}</p>
              <p>{{ m.openCount }} open {{ m.openCount === 1 ? 'claim' : 'claims' }}</p>
            </mat-card-content>
          </mat-card>
        }
      </div>

      <h2>Status</h2>
      <div class="statuses">
        @for (s of e.byStatus; track s.status) {
          <span class="status"><app-status-chip [status]="s.status" /> {{ s.count }}</span>
        }
      </div>
    }

    @if (workload.hasValue()) {
      <h2>Workload</h2>
      <table mat-table [dataSource]="workload.value().officers">
        <ng-container matColumnDef="officerName">
          <th mat-header-cell *matHeaderCellDef>Officer</th>
          <td mat-cell *matCellDef="let o">{{ o.officerName }} ({{ o.marketCode }})</td>
        </ng-container>
        <ng-container matColumnDef="openCount">
          <th mat-header-cell *matHeaderCellDef>Open</th>
          <td mat-cell *matCellDef="let o">{{ o.openCount }}</td>
        </ng-container>
        <ng-container matColumnDef="awaitingInfoCount">
          <th mat-header-cell *matHeaderCellDef>Awaiting info</th>
          <td mat-cell *matCellDef="let o">{{ o.awaitingInfoCount }}</td>
        </ng-container>
        <ng-container matColumnDef="oldestOpenDays">
          <th mat-header-cell *matHeaderCellDef>Oldest open (days)</th>
          <td mat-cell *matCellDef="let o">{{ o.oldestOpenDays ?? '—' }}</td>
        </ng-container>
        <ng-container matColumnDef="idleCount">
          <th mat-header-cell *matHeaderCellDef>Idle (&gt; 48 h)</th>
          <td mat-cell *matCellDef="let o">{{ o.idleCount }}</td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>
      </table>
    }
  `,
  styles: `
    .head { display: flex; align-items: center; justify-content: space-between; }
    .refresh { display: flex; align-items: center; gap: 12px; }
    .note { color: var(--mat-sys-on-surface-variant); }
    .cards { display: flex; flex-wrap: wrap; gap: 16px; }
    .cards mat-card { min-width: 240px; }
    .amount { font: var(--mat-sys-headline-small); margin: 8px 0; }
    .statuses { display: flex; flex-wrap: wrap; gap: 16px; }
    .status { display: inline-flex; align-items: center; gap: 6px; }
    table { width: 100%; }
    .error { color: var(--mat-sys-error); }
  `,
})
export class Dashboard {
  private readonly api = inject(ReportingApi);

  protected readonly columns = ['officerName', 'openCount', 'awaitingInfoCount', 'oldestOpenDays', 'idleCount'];
  protected readonly exposure = rxResource({ stream: () => this.api.exposure() });
  protected readonly workload = rxResource({ stream: () => this.api.workload() });

  protected refresh(): void {
    this.exposure.reload();
    this.workload.reload();
  }

  protected message(err: unknown): string {
    return parseProblem(err).detail;
  }
}
