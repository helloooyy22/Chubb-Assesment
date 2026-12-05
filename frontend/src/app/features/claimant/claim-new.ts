import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { ClaimsApi } from '../../core/api/claims-api';
import { ClaimType, CreateClaimRequest } from '../../core/api/models';
import { applyFieldErrors, parseProblem, showProblem } from '../../core/errors/problem';

const AMOUNT_RE = /^\d+(\.\d{1,2})?$/;

/** Local calendar date as YYYY-MM-DD (toISOString would shift it to UTC). */
function toIsoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

@Component({
  selector: 'app-claim-new',
  imports: [
    ReactiveFormsModule, RouterLink, MatCardModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatDatepickerModule, MatButtonModule,
  ],
  providers: [provideNativeDateAdapter()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Report an incident</h1>
    <mat-card>
      <mat-card-content>
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <mat-form-field>
            <mat-label>Policy</mat-label>
            <mat-select formControlName="policyNumber" (selectionChange)="onPolicyChange($event.value)">
              @for (p of policies.value() ?? []; track p.policyNumber) {
                <mat-option [value]="p.policyNumber" [disabled]="!p.active">
                  {{ p.policyNumber }} · {{ p.productType }} · {{ p.marketCode }}{{ p.active ? '' : ' (expired)' }}
                </mat-option>
              }
            </mat-select>
            @if (form.controls.policyNumber.errors; as e) {
              <mat-error>{{ e['server'] ?? 'Select a policy' }}</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Type</mat-label>
            <mat-select formControlName="type">
              <mat-option value="MOTOR">Motor</mat-option>
              <mat-option value="PROPERTY">Property</mat-option>
            </mat-select>
            <mat-hint>Set from the selected policy</mat-hint>
            @if (form.controls.type.errors; as e) {
              <mat-error>{{ e['server'] }}</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Incident date</mat-label>
            <input matInput [matDatepicker]="picker" [max]="today" formControlName="incidentDate" />
            <mat-datepicker-toggle matIconSuffix [for]="picker" />
            <mat-datepicker #picker />
            @if (form.controls.incidentDate.errors; as e) {
              <mat-error>{{ e['server'] ?? (e['matDatepickerMax'] ? 'Date cannot be in the future' : 'Select a valid date') }}</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Location</mat-label>
            <input matInput formControlName="incidentLocation" maxlength="200" />
            @if (form.controls.incidentLocation.errors; as e) {
              <mat-error>{{ e['server'] ?? 'Location is required (up to 200 characters)' }}</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Description</mat-label>
            <textarea matInput rows="4" formControlName="description" maxlength="2000"></textarea>
            <mat-hint>10 to 2000 characters</mat-hint>
            @if (form.controls.description.errors; as e) {
              <mat-error>{{ e['server'] ?? 'Describe the incident in 10 to 2000 characters' }}</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Claimed amount</mat-label>
            <input matInput inputmode="decimal" formControlName="claimedAmount" />
            <span matTextSuffix>{{ currency() }}</span>
            @if (form.controls.claimedAmount.errors; as e) {
              <mat-error>{{ e['server'] ?? 'Enter an amount above 0 with at most 2 decimals' }}</mat-error>
            }
          </mat-form-field>

          @for (m of formErrors(); track m) {
            <p class="error" role="alert">{{ m }}</p>
          }
          <div class="actions">
            <a mat-button routerLink="/claimant">Cancel</a>
            <button mat-flat-button type="submit" [disabled]="busy()">Submit claim</button>
          </div>
        </form>
      </mat-card-content>
    </mat-card>
  `,
  styles: `
    form { display: flex; flex-direction: column; padding-top: 16px; max-width: 560px; }
    .actions { display: flex; justify-content: flex-end; gap: 8px; }
    .error { color: var(--mat-sys-error); }
  `,
})
export class ClaimNew {
  private readonly api = inject(ClaimsApi);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly today = new Date();
  protected readonly busy = signal(false);
  protected readonly formErrors = signal<string[]>([]);
  protected readonly policies = rxResource({ stream: () => this.api.myPolicies() });

  protected readonly form = new FormGroup({
    policyNumber: new FormControl('', { nonNullable: true, validators: Validators.required }),
    // Preset from the policy; the user cannot change it, hence disabled (read with getRawValue()).
    type: new FormControl<ClaimType | null>({ value: null, disabled: true }),
    incidentDate: new FormControl<Date | null>(null, Validators.required),
    incidentLocation: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(200)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(10), Validators.maxLength(2000)] }),
    claimedAmount: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(AMOUNT_RE), (c) => (Number(c.value) > 0 || !c.value ? null : { positive: true })],
    }),
  });

  private readonly selectedPolicyNumber = toSignal(this.form.controls.policyNumber.valueChanges, { initialValue: '' });
  protected readonly currency = computed(
    () => this.policies.value()?.find((p) => p.policyNumber === this.selectedPolicyNumber())?.currency ?? '',
  );

  protected onPolicyChange(policyNumber: string): void {
    const policy = this.policies.value()?.find((p) => p.policyNumber === policyNumber);
    this.form.controls.type.setValue(policy?.productType ?? null);
  }

  protected submit(): void {
    this.formErrors.set([]);
    const v = this.form.getRawValue();
    if (this.form.invalid || !v.type || !v.incidentDate) {
      this.form.markAllAsTouched();
      return;
    }
    const body: CreateClaimRequest = {
      policyNumber: v.policyNumber,
      type: v.type,
      incidentDate: toIsoDate(v.incidentDate),
      incidentLocation: v.incidentLocation.trim(),
      description: v.description.trim(),
      claimedAmount: v.claimedAmount,
    };
    this.busy.set(true);
    this.api.createClaim(body).subscribe({
      next: (claim) => void this.router.navigate(['/claimant/claims', claim.id]),
      error: (err: unknown) => {
        this.busy.set(false);
        const problem = parseProblem(err);
        if (problem.status === 400) {
          this.formErrors.set(applyFieldErrors(this.form, problem));
        } else {
          showProblem(this.snackBar, err);
        }
      },
    });
  }
}
