import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { ClaimsApi } from '../../../core/api/claims-api';
import { ClaimStatus, ClaimSummary, MarketCode } from '../../../core/api/models';
import { parseProblem } from '../../../core/errors/problem';
import { MoneyPipe } from '../../../shared/money-pipe';
import { StatusChip } from '../../../shared/status-chip/status-chip';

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
  templateUrl: './claim-queue.html',
  styleUrl: './claim-queue.scss',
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
      // Closed claims are never idle; matches the dashboard's idleCount, which counts open claims only.
      idle: claim.status !== 'SETTLED' && claim.status !== 'REJECTED' && now - Date.parse(claim.lastActivityAt) > IDLE_MS,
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
