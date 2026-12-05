import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { ClaimsApi } from '../../core/api/claims-api';
import { ClaimStatus, ClaimSummary, MarketCode } from '../../core/api/models';
import { parseProblem } from '../../core/errors/problem';
import { MoneyPipe } from '../../shared/money-pipe';
import { StatusChip } from '../../shared/status-chip';

const STATUSES: ClaimStatus[] = ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_INFO', 'APPROVED', 'SETTLED', 'REJECTED'];
const MARKETS: MarketCode[] = ['SG', 'HK', 'AU', 'MY', 'TH', 'ID'];
const DAY_MS = 86_400_000;
const IDLE_MS = 48 * 3_600_000;

interface Row {
  claim: ClaimSummary;
  ageDays: number;
  idle: boolean;
}

/** One paged, filterable, sortable list of claims for either the "me" or "unassigned" tab. */
@Component({
  selector: 'app-claim-queue',
  imports: [MatTableModule, MatSortModule, MatPaginatorModule, MatFormFieldModule, MatSelectModule, MatProgressBarModule, RouterLink, StatusChip, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="filters">
      <mat-form-field>
        <mat-label>Status</mat-label>
        <mat-select [value]="status()" (selectionChange)="setStatus($event.value)">
          <mat-option [value]="undefined">All</mat-option>
          @for (s of statuses; track s) { <mat-option [value]="s">{{ s }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Market</mat-label>
        <mat-select [value]="market()" (selectionChange)="setMarket($event.value)">
          <mat-option [value]="undefined">All</mat-option>
          @for (m of markets; track m) { <mat-option [value]="m">{{ m }}</mat-option> }
        </mat-select>
      </mat-form-field>
    </div>

    @if (claims.isLoading()) { <mat-progress-bar mode="indeterminate" aria-label="Loading claims" /> }
    @if (claims.error(); as err) { <p class="error" role="alert">{{ message(err) }}</p> }

    @if (claims.hasValue()) {
      @if (rows().length === 0) {
        <p class="empty">No claims match.</p>
      } @else {
        <table mat-table matSort matSortActive="age" matSortDirection="desc" (matSortChange)="sort.set($event)" [dataSource]="rows()">
          <ng-container matColumnDef="reference">
            <th mat-header-cell *matHeaderCellDef>Reference</th>
            <td mat-cell *matCellDef="let r"><a [routerLink]="['/staff/claims', r.claim.id]">{{ r.claim.reference }}</a></td>
          </ng-container>
          <ng-container matColumnDef="market">
            <th mat-header-cell *matHeaderCellDef>Market</th>
            <td mat-cell *matCellDef="let r">{{ r.claim.marketCode }}</td>
          </ng-container>
          <ng-container matColumnDef="type">
            <th mat-header-cell *matHeaderCellDef>Type</th>
            <td mat-cell *matCellDef="let r">{{ r.claim.type }}</td>
          </ng-container>
          <ng-container matColumnDef="status">
            <th mat-header-cell *matHeaderCellDef>Status</th>
            <td mat-cell *matCellDef="let r"><app-status-chip [status]="r.claim.status" /></td>
          </ng-container>
          <ng-container matColumnDef="claimant">
            <th mat-header-cell *matHeaderCellDef>Claimant</th>
            <td mat-cell *matCellDef="let r">{{ r.claim.claimantName }}</td>
          </ng-container>
          <ng-container matColumnDef="claimed">
            <th mat-header-cell *matHeaderCellDef>Claimed</th>
            <td mat-cell *matCellDef="let r">{{ r.claim.claimedAmount | money: r.claim.currency }}</td>
          </ng-container>
          <ng-container matColumnDef="reserve">
            <th mat-header-cell *matHeaderCellDef>Reserve</th>
            <td mat-cell *matCellDef="let r">{{ r.claim.reserveAmount | money: r.claim.currency }}</td>
          </ng-container>
          <ng-container matColumnDef="age">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Age</th>
            <td mat-cell *matCellDef="let r">
              {{ r.ageDays }} d
              @if (r.idle) { <span class="idle" title="No activity for more than 48 hours">Idle &gt; 48 h</span> }
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table>
      }
      <mat-paginator
        [length]="claims.value().totalElements"
        [pageIndex]="page()"
        [pageSize]="size()"
        [pageSizeOptions]="[10, 20, 50]"
        (page)="onPage($event)"
        aria-label="Select page of claims" />
    }
  `,
  styles: `
    .filters { display: flex; gap: 16px; padding-top: 16px; }
    table { width: 100%; }
    .idle { margin-left: 8px; padding: 2px 8px; border-radius: 12px; background: var(--mat-sys-error-container); color: var(--mat-sys-on-error-container); font: var(--mat-sys-label-small); }
    .empty { padding: 24px 0; color: var(--mat-sys-on-surface-variant); }
    .error { color: var(--mat-sys-error); }
  `,
})
export class ClaimQueue {
  private readonly api = inject(ClaimsApi);

  readonly assignedTo = input.required<'me' | 'unassigned'>();

  protected readonly statuses = STATUSES;
  protected readonly markets = MARKETS;
  protected readonly columns = ['reference', 'market', 'type', 'status', 'claimant', 'claimed', 'reserve', 'age'];

  protected readonly status = signal<ClaimStatus | undefined>(undefined);
  protected readonly market = signal<MarketCode | undefined>(undefined);
  protected readonly page = signal(0);
  protected readonly size = signal(20);
  protected readonly sort = signal<Sort>({ active: 'age', direction: 'desc' });

  protected readonly claims = rxResource({
    params: () => ({ assignedTo: this.assignedTo(), status: this.status(), market: this.market(), page: this.page(), size: this.size() }),
    stream: ({ params }) => this.api.listClaims(params),
  });

  /** The server returns newest first (= age descending); sorting by age only reorders the current page. */
  protected readonly rows = computed<Row[]>(() => {
    const now = Date.now();
    const rows = (this.claims.value()?.content ?? []).map((claim) => ({
      claim,
      ageDays: Math.floor((now - Date.parse(claim.createdAt)) / DAY_MS),
      idle: now - Date.parse(claim.lastActivityAt) > IDLE_MS,
    }));
    return this.sort().direction === 'asc' ? [...rows].reverse() : rows;
  });

  protected setStatus(value: ClaimStatus | undefined): void {
    this.status.set(value);
    this.page.set(0);
  }

  protected setMarket(value: MarketCode | undefined): void {
    this.market.set(value);
    this.page.set(0);
  }

  protected onPage(e: PageEvent): void {
    this.page.set(e.pageIndex);
    this.size.set(e.pageSize);
  }

  protected message(err: unknown): string {
    return parseProblem(err).detail;
  }
}
