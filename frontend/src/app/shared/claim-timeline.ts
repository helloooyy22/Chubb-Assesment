import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HistoryEntry } from '../core/api/models';
import { StatusChip } from './status-chip';
import { TimeAgoPipe } from './time-ago-pipe';

@Component({
  selector: 'app-claim-timeline',
  imports: [StatusChip, TimeAgoPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol aria-label="Claim history">
      @for (entry of history(); track $index) {
        <li>
          <app-status-chip [status]="entry.toStatus" />
          <div class="meta">
            {{ entry.actorName }} ·
            <time [attr.datetime]="entry.at" [title]="entry.at | date: 'medium'">{{ entry.at | timeAgo }}</time>
          </div>
          @if (entry.reason) {
            <p class="reason">{{ entry.reason }}</p>
          }
        </li>
      }
    </ol>
  `,
  styles: `
    ol { list-style: none; margin: 0; padding: 0 0 0 16px; border-left: 2px solid var(--mat-sys-outline-variant); }
    li { padding: 0 0 16px 12px; }
    .meta { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); margin-top: 4px; }
    .reason { margin: 4px 0 0; }
  `,
})
export class ClaimTimeline {
  readonly history = input.required<HistoryEntry[]>();
}
