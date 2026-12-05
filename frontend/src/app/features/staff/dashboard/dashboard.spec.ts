import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('shows exposure per market and currency, and the workload table', async () => {
    const asOf = new Date().toISOString();
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    http.expectOne('/api/v1/dashboard/exposure').flush({
      asOf,
      byMarket: [
        { marketCode: 'SG', currency: 'SGD', openCount: 1, outstanding: '15000.00' },
        { marketCode: 'HK', currency: 'HKD', openCount: 1, outstanding: '28000.00' },
      ],
      byStatus: [{ status: 'SETTLED', count: 3 }],
    });
    http.expectOne('/api/v1/dashboard/workload').flush({
      asOf,
      officers: [{ officerId: 'o', officerName: 'Grace Wong', teamId: 't', marketCode: 'HK', openCount: 1, awaitingInfoCount: 1, oldestOpenDays: 4, idleCount: 0 }],
    });
    await fixture.whenStable();
    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('15,000.00');
    expect(text).toContain('28,000.00');
    expect(text).toContain('Grace Wong');
  });
});
