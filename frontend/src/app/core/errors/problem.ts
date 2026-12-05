import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormGroup } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Problem } from '../api/models';

/** Extracts a Problem (contract §6) from anything an HTTP call can throw. */
export function parseProblem(err: unknown): Problem {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as Partial<Problem> | null;
    if (body && typeof body === 'object' && typeof body.status === 'number') {
      return {
        type: body.type ?? 'about:blank',
        title: body.title ?? 'Error',
        status: body.status,
        detail: body.detail ?? body.title ?? 'Something went wrong.',
        instance: body.instance ?? '',
        errors: body.errors,
      };
    }
    // 0 = network failure; 502/503/504 = the dev proxy or a gateway could not reach the backend.
    if (err.status === 0 || err.status === 502 || err.status === 503 || err.status === 504) {
      return {
        type: 'about:blank',
        title: 'Network error',
        status: 0,
        detail: "Can't reach the server. Check that the backend is running and try again.",
        instance: '',
      };
    }
    return {
      type: 'about:blank',
      title: err.statusText || 'Error',
      status: err.status,
      detail: 'Something went wrong. Please try again.',
      instance: '',
    };
  }
  return {
    type: 'about:blank',
    title: 'Error',
    status: -1,
    detail: 'Something went wrong. Please try again.',
    instance: '',
  };
}

export function showProblem(snackBar: MatSnackBar, err: unknown): Problem {
  const problem = parseProblem(err);
  snackBar.open(problem.detail, 'Dismiss', { duration: 6000 });
  return problem;
}

/**
 * Maps 400 `errors[]` onto form controls (marks them with a `server` error).
 * Returns the messages that matched no control so the caller can show them elsewhere.
 */
export function applyFieldErrors(form: FormGroup, problem: Problem): string[] {
  const unmatched: string[] = [];
  for (const { field, message } of problem.errors ?? []) {
    const control: AbstractControl | null = form.get(field);
    if (control) {
      control.setErrors({ server: message });
      control.markAsTouched();
    } else {
      unmatched.push(message);
    }
  }
  return unmatched;
}
