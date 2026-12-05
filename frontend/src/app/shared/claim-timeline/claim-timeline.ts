import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HistoryEntry } from '../../core/api/models';
import { StatusChip } from '../status-chip/status-chip';
import { TimeAgoPipe } from '../time-ago-pipe';

@Component({
  selector: 'app-claim-timeline',
  imports: [StatusChip, TimeAgoPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './claim-timeline.html',
  styleUrl: './claim-timeline.scss',
})
export class ClaimTimeline {
  readonly history = input.required<HistoryEntry[]>();
}
