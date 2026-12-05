import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatChipsModule } from '@angular/material/chips';
import { ClaimStatus } from '../core/api/models';

const LABELS: Record<ClaimStatus, string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under review',
  AWAITING_INFO: 'Awaiting info',
  APPROVED: 'Approved',
  SETTLED: 'Settled',
  REJECTED: 'Rejected',
};

/** Colour is decoration only: the label text always carries the status. */
@Component({
  selector: 'app-status-chip',
  imports: [MatChipsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<mat-chip [class]="'s-' + status().toLowerCase()" disableRipple>{{ label() }}</mat-chip>`,
  styles: `
    :host { display: inline-block; }
    mat-chip { --mat-chip-label-text-color: #1b1b1f; --mat-chip-elevated-container-color: #e1e2ec; }
    .s-submitted { --mat-chip-elevated-container-color: #d6e3ff; }
    .s-under_review { --mat-chip-elevated-container-color: #ffe08a; }
    .s-awaiting_info { --mat-chip-elevated-container-color: #ffd0b0; }
    .s-approved { --mat-chip-elevated-container-color: #b9eec0; }
    .s-settled { --mat-chip-elevated-container-color: #8fd9a0; }
    .s-rejected { --mat-chip-elevated-container-color: #ffb4ab; }
  `,
})
export class StatusChip {
  readonly status = input.required<ClaimStatus>();
  protected readonly label = computed(() => LABELS[this.status()]);
}
