import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { claimSummary } from '../../../testing/fixtures';
import { ClaimList } from './claim-list';

describe('ClaimList', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists the claimant\'s claims', async () => {
    const fixture = TestBed.createComponent(ClaimList);
    fixture.detectChanges();
    const page = { content: [claimSummary({ reference: 'CLM-HK-000003' })], page: 0, size: 100, totalElements: 1, totalPages: 1 };
    http.expectOne((r) => r.url === '/api/v1/claims').flush(page);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('CLM-HK-000003');
  });

  it('shows an empty state', async () => {
    const fixture = TestBed.createComponent(ClaimList);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/claims').flush({ content: [], page: 0, size: 100, totalElements: 0, totalPages: 0 });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No claims yet');
  });
});
