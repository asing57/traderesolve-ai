import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    localStorage.removeItem('tr.navCollapsed');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('renders the shell with the simulated-AI notice', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('TradeResolve');
    expect(el.textContent).toContain('AI findings are simulated');
  });

  it('links to all six modules', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const links = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('#main-nav a')).map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/dashboard', '/exceptions', '/workflow', '/investigation', '/resolution', '/reports']);
  });

  it('collapses and expands the left navigation, and remembers the choice', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const toggle = el.querySelector<HTMLButtonElement>('.nav-toggle')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('.frame')!.classList.contains('nav-collapsed')).toBe(false);

    toggle.click();
    await fixture.whenStable();
    expect(el.querySelector('.frame')!.classList.contains('nav-collapsed')).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Expand navigation');
    expect(localStorage.getItem('tr.navCollapsed')).toBe('true');

    toggle.click();
    await fixture.whenStable();
    expect(el.querySelector('.frame')!.classList.contains('nav-collapsed')).toBe(false);
    expect(localStorage.getItem('tr.navCollapsed')).toBe('false');
  });

  it('shows a breadcrumb ending at the current page', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const crumbs = (fixture.nativeElement as HTMLElement).querySelectorAll('.breadcrumb li');
    expect(crumbs.length).toBe(2);
    expect(crumbs[0].querySelector('a')?.getAttribute('href')).toBe('/dashboard');
    expect(crumbs[1].querySelector('[aria-current="page"]')?.textContent).toContain('Executive dashboard');
  });
});
