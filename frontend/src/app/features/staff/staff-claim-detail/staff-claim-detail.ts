import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ClaimsApi } from '../../../core/api/claims-api';
import { ReportingApi } from '../../../core/api/reporting-api';
import { ClaimAction, ClaimDetail } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { parseProblem, showProblem } from '../../../core/errors/problem';
import { ClaimFacts } from '../../../shared/claim-facts/claim-facts';
import { ClaimTimeline } from '../../../shared/claim-timeline/claim-timeline';
import { ActionDialog, ActionDialogData } from '../action-dialog/action-dialog';

const LABELS: Record<ClaimAction, string> = {
  ASSIGN: 'Assign',
  SET_RESERVE: 'Set reserve',
  REQUEST_INFO: 'Request info',
  RESPOND_INFO: 'Respond',
  APPROVE: 'Approve',
  SETTLE: 'Settle',
  REJECT: 'Reject',
};

@Component({
  selector: 'app-staff-claim-detail',
  imports: [ReactiveFormsModule, RouterLink, MatCardModule, MatButtonModule, MatFormFieldModule, MatSelectModule, ClaimFacts, ClaimTimeline],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './staff-claim-detail.html',
  styleUrl: './staff-claim-detail.scss',
})
export class StaffClaimDetail {
  private readonly api = inject(ClaimsApi);
  private readonly reporting = inject(ReportingApi);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly claim = signal<ClaimDetail | null>(null);
  protected readonly notFound = signal(false);
  protected readonly busy = signal(false);
  protected readonly confirming = signal<ClaimAction | null>(null);
  protected readonly isManager = computed(() => this.auth.isRole('MANAGER'));
  protected readonly officer = new FormControl<string | null>(null, Validators.required);

  /** Managers pick the officer from the reporting workload list (the claims API has no officer list). */
  private readonly workload = rxResource({
    params: () => (this.isManager() ? true : undefined),
    stream: () => this.reporting.workload(),
  });

  /** Buttons come only from the server's allowedActions. */
  protected readonly actions = computed(() => this.claim()?.allowedActions ?? []);

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  protected label(action: ClaimAction): string {
    return LABELS[action];
  }

  protected officers(c: ClaimDetail) {
    return (this.workload.value()?.officers ?? []).filter((o) => o.marketCode === c.marketCode);
  }

  private load(id: string): void {
    this.api.getClaim(id).subscribe({
      next: (c) => this.claim.set(c),
      error: (err: unknown) => {
        if (parseProblem(err).status === 404) {
          this.notFound.set(true);
        } else {
          showProblem(this.snackBar, err);
        }
      },
    });
  }

  protected start(c: ClaimDetail, action: ClaimAction): void {
    switch (action) {
      case 'ASSIGN':
      case 'APPROVE':
        this.officer.reset();
        this.confirming.set(action);
        return;
      case 'SET_RESERVE':
        return this.ask(c, { title: 'Set reserve', label: 'Reserve amount', kind: 'amount', submitLabel: 'Set reserve', currency: c.currency, initial: c.reserveAmount ?? '' },
          (v) => this.api.setReserve(c.id, { amount: v, expectedVersion: c.version }));
      case 'SETTLE':
        return this.ask(c, { title: 'Settle claim', label: 'Settled amount', kind: 'amount', submitLabel: 'Settle', currency: c.currency, initial: c.reserveAmount ?? '' },
          (v) => this.api.settle(c.id, { settledAmount: v, expectedVersion: c.version }));
      case 'REQUEST_INFO':
        return this.ask(c, { title: 'Request information', label: 'Question for the claimant', kind: 'text', submitLabel: 'Send request', min: 5, max: 1000 },
          (v) => this.api.requestInfo(c.id, { question: v, expectedVersion: c.version }));
      case 'REJECT':
        return this.ask(c, { title: 'Reject claim', label: 'Reason', kind: 'text', submitLabel: 'Reject', min: 5, max: 500 },
          (v) => this.api.reject(c.id, { reason: v, expectedVersion: c.version }));
      default:
        return;
    }
  }

  protected confirm(c: ClaimDetail, action: ClaimAction): void {
    this.confirming.set(null);
    if (action === 'ASSIGN') {
      const officerId = this.isManager() ? (this.officer.value ?? undefined) : undefined;
      this.run(c, this.api.assign(c.id, { officerId, expectedVersion: c.version }));
    } else {
      this.run(c, this.api.approve(c.id, { expectedVersion: c.version }));
    }
  }

  private ask(c: ClaimDetail, data: ActionDialogData, call: (value: string) => Observable<ClaimDetail>): void {
    this.dialog
      .open<ActionDialog, ActionDialogData, string>(ActionDialog, { data })
      .afterClosed()
      .subscribe((value) => {
        if (value) {
          this.run(c, call(value));
        }
      });
  }

  /** Runs one command. A 409 shows the server's detail and reloads the claim. */
  private run(c: ClaimDetail, call$: Observable<ClaimDetail>): void {
    this.busy.set(true);
    call$.subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.claim.set(updated);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        const problem = showProblem(this.snackBar, err);
        if (problem.status === 409) {
          this.load(c.id);
        }
      },
    });
  }
}
