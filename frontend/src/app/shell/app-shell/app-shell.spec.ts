import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { AppShell } from './app-shell';

describe('AppShell', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  });

  it('shows staff navigation and the user name for an officer', async () => {
    const auth = TestBed.inject(AuthService);
    vi.spyOn(auth, 'user').mockReturnValue({ id: 'o-1', name: 'Priya Nair', email: 'p@x', role: 'OFFICER', teamId: 't', marketCode: 'SG' });
    vi.spyOn(auth, 'isRole').mockImplementation((...roles) => roles.includes('OFFICER'));
    const fixture = TestBed.createComponent(AppShell);
    await fixture.whenStable();
    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Priya Nair (OFFICER)');
    expect(text).toContain('Dashboard');
  });

  it('hides staff navigation when signed out', async () => {
    const fixture = TestBed.createComponent(AppShell);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Log out');
  });
});
