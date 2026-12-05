import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { ClaimDetail } from '../core/api/models';
import { MoneyPipe } from './money-pipe';
import { StatusChip } from './status-chip';
import { TimeAgoPipe } from './time-ago-pipe';

/** Read-only facts, decision panel and info-request history, shared by claimant and staff detail pages. */
@Component({
  selector: 'app-claim-facts',
  imports: [MatCardModule, StatusChip, MoneyPipe, TimeAgoPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = claim();
    <mat-card>
      <mat-card-header>
        <mat-card-title>{{ c.reference }}</mat-card-title>
        <mat-card-subtitle>{{ c.type }} · {{ c.marketCode }} · policy {{ c.policyNumber }}</mat-card-subtitle>
        <app-status-chip class="chip" [status]="c.status" />
      </mat-card-header>
      <mat-card-content>
        <dl>
          <dt>Claimant</dt><dd>{{ c.claimantName }}</dd>
          <dt>Incident</dt><dd>{{ c.incidentDate | date: 'mediumDate' }}, {{ c.incidentLocation }}</dd>
          <dt>Description</dt><dd class="text">{{ c.description }}</dd>
          <dt>Claimed amount</dt><dd>{{ c.claimedAmount | money: c.currency }}</dd>
          <dt>Reserve</dt><dd>{{ c.reserveAmount | money: c.currency }}</dd>
          <dt>Assigned officer</dt><dd>{{ c.assignedOfficerName ?? 'Unassigned' }}</dd>
          <dt>Last activity</dt><dd>{{ c.lastActivityAt | timeAgo }}</dd>
        </dl>
      </mat-card-content>
    </mat-card>

    @if (c.status === 'SETTLED') {
      <mat-card class="decision" appearance="outlined">
        <mat-card-header><mat-card-title>Settled</mat-card-title></mat-card-header>
        <mat-card-content>Settled amount: <strong>{{ c.settledAmount | money: c.currency }}</strong></mat-card-content>
      </mat-card>
    }
    @if (c.status === 'REJECTED') {
      <mat-card class="decision" appearance="outlined">
        <mat-card-header><mat-card-title>Rejected</mat-card-title></mat-card-header>
        <mat-card-content>Reason: {{ c.rejectionReason }}</mat-card-content>
      </mat-card>
    }

    @if (c.infoRequests.length) {
      <mat-card appearance="outlined">
        <mat-card-header><mat-card-title>Information requests</mat-card-title></mat-card-header>
        <mat-card-content>
          @for (r of c.infoRequests; track r.id) {
            <div class="request">
              <p><strong>{{ r.requestedByName }} asked</strong> ({{ r.requestedAt | timeAgo }}): {{ r.question }}</p>
              @if (r.response !== null) {
                <p class="answer">Reply ({{ r.respondedAt ?? '' | timeAgo }}): {{ r.response }}</p>
              } @else {
                <p class="answer pending">Awaiting reply</p>
              }
            </div>
          }
        </mat-card-content>
      </mat-card>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 16px; }
    mat-card-header { align-items: center; }
    .chip { margin-left: auto; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: 8px 24px; margin: 16px 0 0; }
    dt { color: var(--mat-sys-on-surface-variant); }
    dd { margin: 0; }
    .text { white-space: pre-wrap; }
    .request p { margin: 8px 0; }
    .answer { margin-left: 16px; }
    .pending { color: var(--mat-sys-on-surface-variant); font-style: italic; }
  `,
})
export class ClaimFacts {
  readonly claim = input.required<ClaimDetail>();
}
