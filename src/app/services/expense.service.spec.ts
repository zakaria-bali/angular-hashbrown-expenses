import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Expense } from '../models/expense.model';
import { ExpenseService } from './expense.service';

const MOCK_EXPENSES: Expense[] = [
  {
    id: 'exp-1',
    amount: 640,
    category: 'Housing',
    date: '2026-12-01',
    note: 'Monthly rent',
  },
  {
    id: 'exp-2',
    amount: 86.5,
    category: 'Food',
    date: '2026-12-03',
    note: 'Groceries',
  },
];

describe('ExpenseService', () => {
  let service: ExpenseService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ExpenseService);
    httpMock = TestBed.inject(HttpTestingController);

    httpMock.expectOne('/api/expenses').flush(MOCK_EXPENSES);
    httpMock.expectOne('/api/budget').flush({ monthlyBudget: 1400 });
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should load initial expenses and budget from the API', () => {
    expect(service.expenses().length).toBe(2);
    expect(service.totalSpent()).toBeCloseTo(726.5, 2);
    expect(service.monthlyBudget()).toBe(1400);
    expect(service.categorySummaries().length).toBe(2);
  });

  it('should add and remove an expense via the API', () => {
    service.addExpense({
      amount: 25.5,
      category: 'Food',
      date: '2026-12-10',
      note: 'Lunch tacos',
    });

    const createReq = httpMock.expectOne({ method: 'POST', url: '/api/expenses' });
    expect(createReq.request.body).toEqual({
      amount: 25.5,
      category: 'Food',
      date: '2026-12-10',
      note: 'Lunch tacos',
    });
    createReq.flush({ id: 'exp-new', ...createReq.request.body });

    expect(service.expenses().length).toBe(3);
    expect(service.totalSpent()).toBeCloseTo(752, 2);

    service.removeExpense('exp-new');
    const deleteReq = httpMock.expectOne({ method: 'DELETE', url: '/api/expenses/exp-new' });
    deleteReq.flush({ deleted: true, id: 'exp-new' });

    expect(service.expenses().length).toBe(2);
    expect(service.totalSpent()).toBeCloseTo(726.5, 2);
  });

  it('should filter expenses by selected category', () => {
    service.selectCategory('Food');
    const filtered = service.filteredExpenses();

    expect(filtered.length).toBe(1);
    expect(filtered[0].category).toBe('Food');
  });

  it('should update monthly budget via the API and recompute severity', () => {
    service.updateBudget(800);
    const req1 = httpMock.expectOne({ method: 'PUT', url: '/api/budget' });
    expect(req1.request.body).toEqual({ monthlyBudget: 800 });
    req1.flush({ monthlyBudget: 800 });
    expect(service.budgetStatus().severity).toBe('warning');

    service.updateBudget(500);
    const req2 = httpMock.expectOne({ method: 'PUT', url: '/api/budget' });
    req2.flush({ monthlyBudget: 500 });
    expect(service.budgetStatus().severity).toBe('exceeded');
  });
});
