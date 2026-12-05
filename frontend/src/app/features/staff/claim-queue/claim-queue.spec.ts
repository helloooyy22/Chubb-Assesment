import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { claimSummary } from '../../../testing/fixtures';
import { ClaimQueue } from './claim-queue';

describe('ClaimQueue', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks for the right queue and flags only open idle claims', async () => {
    const old = new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString();
    const fixture = TestBed.createComponent(ClaimQueue);
    fixture.componentRef.setInput('assignedTo', 'unassigned');
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === '/api/v1/claims');
    expect(req.request.params.get('assignedTo')).toBe('unassigned');
    req.flush({
      content: [
        claimSummary({ id: 'a', reference: 'CLM-SG-000002', status: 'UNDER_REVIEW', lastActivityAt: old, createdAt: old }),
        claimSummary({ id: 'b', reference: 'CLM-SG-000009', status: 'SETTLED', lastActivityAt: old, createdAt: old }),
      ],
      page: 0, size: 20, totalElements: 2, totalPages: 1,
    });
    await fixture.whenStable();
    const rows: HTMLElement[] = [...fixture.nativeElement.querySelectorAll('tr[mat-row], tr.mat-mdc-row')];
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('Idle');
    expect(rows[1].textContent).not.toContain('Idle');
  });
});
