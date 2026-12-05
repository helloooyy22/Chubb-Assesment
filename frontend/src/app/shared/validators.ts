import { ValidatorFn } from '@angular/forms';

const AMOUNT_RE = /^\d+(\.\d{1,2})?$/;

/** A positive decimal string with at most 2 places. Validation only, no arithmetic. */
export const positiveAmount: ValidatorFn = (control) => {
  const value = String(control.value ?? '');
  if (value === '') {
    return null; // leave emptiness to Validators.required
  }
  return AMOUNT_RE.test(value) && /[1-9]/.test(value) ? null : { amount: true };
};
