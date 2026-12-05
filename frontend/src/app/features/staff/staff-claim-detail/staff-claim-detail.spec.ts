import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ClaimAction } from '../../../core/api/models';
import { claimDetail } from '../../../testing/fixtures';
import { StaffClaimDetail } from './staff-claim-detail';

describe('StaffClaimDetail', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function render(allowedActions: ClaimAction[]) {
    const fixture = TestBed.createComponent(StaffClaimDetail);
    fixture.componentRef.setInput('id', 'c-1');
    fixture.detectChanges();
    http.expectOne('/api/v1/claims/c-1').flush(claimDetail({ allowedActions }));
    await fixture.whenStable();
    return fixture;
  }

  it('renders exactly the buttons the server allows', async () => {
    const fixture = await render(['SET_RESERVE', 'APPROVE']);
    const labels = [...fixture.nativeElement.querySelectorAll('.actions button, button')].map((b: Element) => b.textContent?.trim());
    expect(labels).toContain('Set reserve');
    expect(labels).toContain('Approve');
    expect(labels).not.toContain('Settle');
  });

  it('says so when no action is allowed', async () => {
    const fixture = await render([]);
    expect(fixture.nativeElement.textContent).toContain('No actions available for you on this claim.');
  });

  it('asks for confirmation before approving, then posts with the version', async () => {
    const fixture = await render(['APPROVE']);
    const find = (label: string) => [...fixture.nativeElement.querySelectorAll('button')].find((b: HTMLButtonElement) => b.textContent?.trim() === label) as HTMLButtonElement;
    find('Approve').click();
    await fixture.whenStable();
    find('Confirm').click();
    const req = http.expectOne('/api/v1/claims/c-1/approve');
    expect(req.request.body).toEqual({ expectedVersion: 1 });
    req.flush(claimDetail({ status: 'APPROVED', allowedActions: ['SETTLE'] }));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Approved');
  });
});
