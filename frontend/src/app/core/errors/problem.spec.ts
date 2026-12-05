import { FormControl, FormGroup } from '@angular/forms';
import { Problem } from '../api/models';
import { applyFieldErrors } from './problem';

describe('applyFieldErrors', () => {
  const problem: Problem = {
    type: 'about:blank',
    title: 'Bad Request',
    status: 400,
    detail: 'Validation failed',
    instance: '/api/v1/claims',
    errors: [
      { field: 'description', message: 'size must be between 10 and 2000' },
      { field: 'unknownField', message: 'not on the form' },
    ],
  };

  it('sets a server error on matching controls and returns unmatched messages', () => {
    const form = new FormGroup({
      description: new FormControl(''),
      incidentLocation: new FormControl(''),
    });

    const unmatched = applyFieldErrors(form, problem);

    expect(form.get('description')?.errors).toEqual({ server: 'size must be between 10 and 2000' });
    expect(form.get('description')?.touched).toBe(true);
    expect(form.get('incidentLocation')?.errors).toBeNull();
    expect(unmatched).toEqual(['not on the form']);
  });

  it('does nothing when the problem has no errors', () => {
    const form = new FormGroup({ description: new FormControl('') });
    expect(applyFieldErrors(form, { ...problem, errors: undefined })).toEqual([]);
    expect(form.valid).toBe(true);
  });
});
