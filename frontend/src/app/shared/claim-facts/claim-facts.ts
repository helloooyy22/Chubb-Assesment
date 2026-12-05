import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { ClaimDetail } from '../../core/api/models';
import { MoneyPipe } from '../money-pipe';
import { StatusChip } from '../status-chip/status-chip';
import { TimeAgoPipe } from '../time-ago-pipe';

/** Read-only facts, decision panel and info-request history, shared by claimant and staff detail pages. */
@Component({
  selector: 'app-claim-facts',
  imports: [MatCardModule, StatusChip, MoneyPipe, TimeAgoPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './claim-facts.html',
  styleUrl: './claim-facts.scss',
})
export class ClaimFacts {
  readonly claim = input.required<ClaimDetail>();
}
