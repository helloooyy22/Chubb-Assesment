import { rxResource } from '@angular/core/rxjs-interop';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { ClaimsApi } from '../../../core/api/claims-api';
import { parseProblem } from '../../../core/errors/problem';
import { MoneyPipe } from '../../../shared/money-pipe';
import { StatusChip } from '../../../shared/status-chip/status-chip';
import { TimeAgoPipe } from '../../../shared/time-ago-pipe';

@Component({
  selector: 'app-claim-list',
  imports: [MatTableModule, MatButtonModule, MatProgressBarModule, RouterLink, StatusChip, MoneyPipe, TimeAgoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './claim-list.html',
  styleUrl: './claim-list.scss',
})
export class ClaimList {
  private readonly api = inject(ClaimsApi);

  protected readonly columns = ['reference', 'type', 'status', 'claimedAmount', 'lastActivityAt'];
  protected readonly claims = rxResource({ stream: () => this.api.listClaims({ size: 100 }) });

  protected message(err: unknown): string {
    return parseProblem(err).detail;
  }
}
