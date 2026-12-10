import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHashbrown } from '@hashbrownai/angular';
import { App } from './app';
import { routes } from './app.routes';

const MOCK_EXPENSES = [
  {
    id: 'exp-1',
    amount: 640,
    category: 'Housing',
    date: '2026-12-01',
    note: 'Monthly rent',
  },
];

describe('App', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideHashbrown({ baseUrl: '/api/chat' }),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function flushInitialData(): void {
    httpMock.expectOne('/api/expenses').flush(MOCK_EXPENSES);
    httpMock.expectOne('/api/budget').flush({ monthlyBudget: 1400 });
  }

  it('should create the app shell with navigation and shared chat popup', async () => {
    const fixture = TestBed.createComponent(App);
    flushInitialData();
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Expense Tracker');
    expect(compiled.querySelectorAll('nav a').length).toBe(4);
    expect(compiled.querySelector('app-chat-popup')).toBeTruthy();
  });

  it('should keep the shared chat popup open while navigating across all routes', async () => {
    const fixture = TestBed.createComponent(App);
    flushInitialData();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/dashboard');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const launcher = compiled.querySelector(
      'button[aria-label="Toggle AI Budget Assistant chat"]',
    ) as HTMLButtonElement;
    expect(launcher).toBeTruthy();
    launcher.click();
    fixture.detectChanges();

    expect(
      compiled.querySelector('section[aria-label="AI Budget Assistant chat popup"]'),
    ).toBeTruthy();
    expect(compiled.textContent).toContain('Show me my spending by category');

    await router.navigateByUrl('/expenses');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(compiled.querySelector('app-expense-table')).toBeTruthy();
    expect(
      compiled.querySelector('section[aria-label="AI Budget Assistant chat popup"]'),
    ).toBeTruthy();

    await router.navigateByUrl('/analytics');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(compiled.querySelector('app-category-chart')).toBeTruthy();
    expect(
      compiled.querySelector('section[aria-label="AI Budget Assistant chat popup"]'),
    ).toBeTruthy();

    await router.navigateByUrl('/add');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(compiled.querySelector('form')).toBeTruthy();
    expect(
      compiled.querySelector('section[aria-label="Quick fill expense with AI"]'),
    ).toBeTruthy();
    expect(compiled.textContent).toContain('taxi 80 last friday');
    expect(
      compiled.querySelector('section[aria-label="AI Budget Assistant chat popup"]'),
    ).toBeTruthy();
  });
});
