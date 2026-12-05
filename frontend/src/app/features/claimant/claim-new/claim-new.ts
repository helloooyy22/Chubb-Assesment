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
import { ClaimsApi } from '../../../core/api/claims-api';
import { ClaimType, CreateClaimRequest } from '../../../core/api/models';
import { applyFieldErrors, parseProblem, showProblem } from '../../../core/errors/problem';
import { positiveAmount } from '../../../shared/validators';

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
  templateUrl: './claim-new.html',
  styleUrl: './claim-new.scss',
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
    claimedAmount: new FormControl('', { nonNullable: true, validators: [Validators.required, positiveAmount] }),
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
