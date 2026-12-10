import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { s } from '@hashbrownai/core';
import { routes } from '../app.routes';
import { Expense } from '../models/expense.model';
import { ExpenseDraftService } from '../services/expense-draft.service';
import { ExpenseService } from '../services/expense.service';
import {
  addExpenseTool,
  expenseTools,
  getBudgetTool,
  getExpensesTool,
  navigateToTool,
  updateBudgetTool,
} from './expense.tools';

const MOCK_EXPENSES: Expense[] = [
  {
    id: 'exp-nov-1',
    amount: 42,
    category: 'Transport',
    date: '2026-11-04',
    note: 'Monthly metro pass',
  },
  {
    id: 'exp-nov-2',
    amount: 35.5,
    category: 'Transport',
    date: '2026-11-18',
    note: 'Airport taxi ride',
  },
  {
    id: 'exp-dec-1',
    amount: 86.5,
    category: 'Food',
    date: '2026-12-03',
    note: 'Groceries',
  },
];

describe('expenseTools', () => {
  let injector: EnvironmentInjector;
  let httpMock: HttpTestingController;
  let expenseService: ExpenseService;
  let draftService: ExpenseDraftService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    injector = TestBed.inject(EnvironmentInjector);
    httpMock = TestBed.inject(HttpTestingController);
    expenseService = TestBed.inject(ExpenseService);
    draftService = TestBed.inject(ExpenseDraftService);
    router = TestBed.inject(Router);

    httpMock.expectOne('/api/expenses').flush(MOCK_EXPENSES);
    httpMock.expectOne('/api/budget').flush({ monthlyBudget: 1400 });
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('produces valid JSON schemas for all tools', () => {
    for (const tool of expenseTools) {
      const jsonSchema = s.toJsonSchema(tool.schema as s.HashbrownType);
      expect(jsonSchema).toBeTruthy();
      expect(jsonSchema.type).toBe('object');
    }
  });

  it('navigateTo navigates the router and applies optional category filter', async () => {
    const controller = new AbortController();
    const result = await runInInjectionContext(injector, () =>
      navigateToTool.handler(
        { page: 'expenses', category: 'Food' },
        controller.signal,
      ),
    );

    expect(result).toEqual({ navigatedTo: '/expenses', selectedCategory: 'Food' });
    expect(router.url).toBe('/expenses');
    expect(expenseService.selectedCategory()).toBe('Food');
  });

  it('getExpenses navigates to /expenses, filters by month and category, and returns summaries', async () => {
    const controller = new AbortController();
    const result = await runInInjectionContext(injector, () =>
      getExpensesTool.handler(
        { month: 'November', category: 'Transport' },
        controller.signal,
      ),
    );

    expect(router.url).toBe('/expenses');
    expect(expenseService.selectedCategory()).toBe('Transport');
    expect(result.navigatedTo).toBe('/expenses');
    expect(result.count).toBe(2);
    expect(result.totalAmount).toBe(77.5);
    expect(result.byCategory).toEqual([
      { category: 'Transport', total: 77.5, count: 2, percentage: 100 },
    ]);
    expect(result.expenses.every((e) => e.category === 'Transport')).toBe(true);
  });

  it('addExpense navigates to /add, fills the visible draft form, and saves to the backend', async () => {
    const controller = new AbortController();
    const promise = runInInjectionContext(injector, () =>
      addExpenseTool.handler(
        {
          amount: 45,
          category: 'Food',
          date: '2026-12-09',
          note: 'Groceries (45 dirhams)',
        },
        controller.signal,
      ),
    );

    await Promise.resolve();
    const req = httpMock.expectOne({ method: 'POST', url: '/api/expenses' });
    expect(req.request.body).toEqual({
      amount: 45,
      category: 'Food',
      date: '2026-12-09',
      note: 'Groceries (45 dirhams)',
    });
    req.flush({ id: 'exp-created', ...req.request.body });

    const result = await promise;
    expect(router.url).toBe('/add');
    expect(result.navigatedTo).toBe('/add');
    expect(result.saved).toBe(true);
    expect(result.expense.id).toBe('exp-created');
    expect(draftService.aiStatus()).toBe('saved');
    expect(draftService.amount()).toBe(45);
    expect(draftService.category()).toBe('Food');
    expect(draftService.date()).toBe('2026-12-09');
    expect(draftService.note()).toBe('Groceries (45 dirhams)');
    expect(expenseService.expenses().some((e) => e.id === 'exp-created')).toBe(
      true,
    );
  });

  it('getBudget navigates to /analytics and returns overall and category-specific summaries', async () => {
    const controller = new AbortController();

    const foodBudget = await runInInjectionContext(injector, () =>
      getBudgetTool.handler({ category: 'Food' }, controller.signal),
    );
    expect(router.url).toBe('/analytics');
    expect(expenseService.selectedCategory()).toBe('Food');
    expect('category' in foodBudget && foodBudget.category).toBe('Food');
    expect('categorySpent' in foodBudget && foodBudget.categorySpent).toBe(86.5);

    const overallBudget = await runInInjectionContext(injector, () =>
      getBudgetTool.handler({ category: null }, controller.signal),
    );
    expect('monthlyBudget' in overallBudget && overallBudget.monthlyBudget).toBe(
      1400,
    );
    expect('totalSpent' in overallBudget && overallBudget.totalSpent).toBe(164);
  });

  it('updateBudget persists the new monthly budget and navigates to /analytics', async () => {
    const controller = new AbortController();
    const promise = runInInjectionContext(injector, () =>
      updateBudgetTool.handler({ monthlyBudget: 1800 }, controller.signal),
    );

    const req = httpMock.expectOne({ method: 'PUT', url: '/api/budget' });
    expect(req.request.body).toEqual({ monthlyBudget: 1800 });
    req.flush({ monthlyBudget: 1800 });

    const result = await promise;
    expect(router.url).toBe('/analytics');
    expect(result.monthlyBudget).toBe(1800);
    expect(expenseService.monthlyBudget()).toBe(1800);
  });
});
