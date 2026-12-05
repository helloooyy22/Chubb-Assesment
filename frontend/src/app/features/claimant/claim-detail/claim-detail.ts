import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, filter, merge, switchMap, timer } from 'rxjs';
import { ClaimsApi } from '../../../core/api/claims-api';
import { ClaimDetail } from '../../../core/api/models';
import { applyFieldErrors, parseProblem, showProblem } from '../../../core/errors/problem';
import { ClaimFacts } from '../../../shared/claim-facts/claim-facts';
import { ClaimTimeline } from '../../../shared/claim-timeline/claim-timeline';

const POLL_MS = 15_000;

@Component({
  selector: 'app-claim-detail',
  imports: [ReactiveFormsModule, RouterLink, MatCardModule, MatButtonModule, MatFormFieldModule, MatInputModule, ClaimFacts, ClaimTimeline],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './claim-detail.html',
  styleUrl: './claim-detail.scss',
})
export class ClaimDetailPage {
  private readonly api = inject(ClaimsApi);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly id = input.required<string>();

  protected readonly claim = signal<ClaimDetail | null>(null);
  protected readonly notFound = signal(false);
  protected readonly busy = signal(false);
  protected readonly replyForm = new FormGroup({
    response: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(5), Validators.maxLength(1000)],
    }),
  });

  private readonly refresh$ = new Subject<void>();

  constructor() {
    toObservable(this.id)
      .pipe(
        switchMap((id) =>
          merge(
            // Poll every 15 s, but not while the reply box holds unsaved text.
            timer(0, POLL_MS).pipe(filter(() => !this.replyForm.controls.response.value)),
            this.refresh$,
          ).pipe(
            switchMap(() =>
              this.api.getClaim(id).pipe(
                catchError((err: unknown) => {
                  if (parseProblem(err).status === 404) {
                    this.notFound.set(true);
                  } else {
                    showProblem(this.snackBar, err);
                  }
                  return EMPTY;
                }),
              ),
            ),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((claim) => this.claim.set(claim));
  }

  protected openRequest(c: ClaimDetail) {
    return c.infoRequests.find((r) => r.response === null);
  }

  protected reply(c: ClaimDetail, requestId: string): void {
    if (this.replyForm.invalid) {
      this.replyForm.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.api.respondInfo(c.id, requestId, { response: this.replyForm.controls.response.value.trim(), expectedVersion: c.version }).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.replyForm.reset();
        this.claim.set(updated);
        this.snackBar.open('Reply sent', 'Dismiss', { duration: 4000 });
      },
      error: (err: unknown) => {
        this.busy.set(false);
        const problem = parseProblem(err);
        if (problem.status === 400) {
          const unmatched = applyFieldErrors(this.replyForm, problem);
          if (unmatched.length) this.snackBar.open(unmatched.join(' '), 'Dismiss', { duration: 6000 });
          return;
        }
        showProblem(this.snackBar, err);
        if (problem.status === 409) {
          this.replyForm.reset();
          this.refresh$.next();
        }
      },
    });
  }
}
