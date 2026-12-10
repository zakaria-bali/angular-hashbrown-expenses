import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, tap } from 'rxjs';
import {
  BudgetSeverity,
  BudgetStatus,
  CategorySummary,
  EXPENSE_CATEGORIES,
  Expense,
  ExpenseCategory,
} from '../models/expense.model';

interface BudgetResponse {
  monthlyBudget: number;
}

const MONTH_NAMES: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

function matchesMonthFilter(expenseDate: string, monthFilter: string): boolean {
  const normalized = monthFilter.trim().toLowerCase();
  if (!normalized) return true;

  // Exact YYYY-MM prefix (e.g. "2026-11")
  if (/^\d{4}-\d{1,2}$/.test(normalized)) {
    const [year, month] = normalized.split('-');
    return expenseDate.startsWith(`${year}-${month.padStart(2, '0')}`);
  }

  // Month number alone (e.g. "11" or "09")
  if (/^\d{1,2}$/.test(normalized)) {
    const padded = normalized.padStart(2, '0');
    return expenseDate.slice(5, 7) === padded;
  }

  // Month name with optional year (e.g. "November", "Nov", "November 2026")
  const tokens = normalized.split(/[\s,-]+/).filter(Boolean);
  const yearToken = tokens.find((t) => /^\d{4}$/.test(t));
  const monthToken = tokens.find((t) => t in MONTH_NAMES);

  if (monthToken) {
    const monthNum = MONTH_NAMES[monthToken];
    if (yearToken) {
      return expenseDate.startsWith(`${yearToken}-${monthNum}`);
    }
    return expenseDate.slice(5, 7) === monthNum;
  }

  return expenseDate.toLowerCase().includes(normalized);
}

function normalizeCategory(value?: string | null): ExpenseCategory | undefined {
  if (!value) return undefined;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed === 'all') return undefined;
  return EXPENSE_CATEGORIES.find((c) => c.toLowerCase() === trimmed);
}

@Injectable({ providedIn: 'root' })
export class ExpenseService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = '/api';

  private readonly _expenses = signal<Expense[]>([]);
  private readonly _monthlyBudget = signal<number>(1400);
  private readonly _selectedCategory = signal<ExpenseCategory | 'All'>('All');
  private readonly _loading = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);

  readonly expenses = this._expenses.asReadonly();
  readonly monthlyBudget = this._monthlyBudget.asReadonly();
  readonly selectedCategory = this._selectedCategory.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  readonly totalSpent = computed(() =>
    this._expenses().reduce((sum, item) => sum + item.amount, 0),
  );

  readonly filteredExpenses = computed(() => {
    const category = this._selectedCategory();
    const list =
      category === 'All'
        ? this._expenses()
        : this._expenses().filter((e) => e.category === category);

    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  });

  readonly recentExpenses = computed(() => this.filteredExpenses().slice(0, 4));

  readonly categorySummaries = computed<CategorySummary[]>(() => {
    const total = this.totalSpent();
    const totals = new Map<ExpenseCategory, { total: number; count: number }>();

    for (const expense of this._expenses()) {
      const current = totals.get(expense.category) ?? { total: 0, count: 0 };
      totals.set(expense.category, {
        total: current.total + expense.amount,
        count: current.count + 1,
      });
    }

    return Array.from(totals.entries())
      .map(([category, { total: catTotal, count }]) => ({
        category,
        total: catTotal,
        count,
        percentage: total > 0 ? (catTotal / total) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);
  });

  readonly budgetStatus = computed<BudgetStatus>(() => {
    const limit = this._monthlyBudget();
    const spent = this.totalSpent();
    const remaining = limit - spent;
    const percentage = limit > 0 ? (spent / limit) * 100 : 0;

    let severity: BudgetSeverity = 'ok';
    if (percentage > 100) {
      severity = 'exceeded';
    } else if (percentage >= 80) {
      severity = 'warning';
    }

    return {
      limit,
      spent,
      remaining,
      percentage,
      severity,
    };
  });

  constructor() {
    this.refresh();
  }

  refresh(): void {
    this._loading.set(true);
    this._error.set(null);

    this.http.get<Expense[]>(`${this.apiBase}/expenses`).subscribe({
      next: (expenses) => {
        this._expenses.set(expenses);
        this._loading.set(false);
      },
      error: () => {
        this._error.set(
          'Could not reach the backend API. Make sure the NestJS server is running on port 3001.',
        );
        this._loading.set(false);
      },
    });

    this.http.get<BudgetResponse>(`${this.apiBase}/budget`).subscribe({
      next: ({ monthlyBudget }) => {
        if (Number.isFinite(monthlyBudget) && monthlyBudget > 0) {
          this._monthlyBudget.set(monthlyBudget);
        }
      },
      error: () => {
        // Error banner already handled if API is unreachable
      },
    });
  }

  getExpensesByFilter(filters?: {
    month?: string | null;
    category?: ExpenseCategory | string | null;
  }): Expense[] {
    const month = filters?.month?.trim() || null;
    const category = normalizeCategory(filters?.category);

    return this._expenses()
      .filter((expense) => {
        if (month && !matchesMonthFilter(expense.date, month)) {
          return false;
        }
        if (category && expense.category !== category) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  getBudgetSummary(categoryInput?: ExpenseCategory | string | null) {
    const status = this.budgetStatus();
    const category = normalizeCategory(categoryInput);
    const summaries = this.categorySummaries();

    if (category) {
      const catSummary = summaries.find((item) => item.category === category);
      const categorySpent = Math.round((catSummary?.total ?? 0) * 100) / 100;
      const shareOfBudget =
        status.limit > 0
          ? Math.round((categorySpent / status.limit) * 1000) / 10
          : 0;

      return {
        category,
        categorySpent,
        categoryExpenseCount: catSummary?.count ?? 0,
        shareOfBudgetPercentage: shareOfBudget,
        shareOfTotalSpendingPercentage:
          Math.round((catSummary?.percentage ?? 0) * 10) / 10,
        overallMonthlyBudget: status.limit,
        overallTotalSpent: Math.round(status.spent * 100) / 100,
        overallRemaining: Math.round(status.remaining * 100) / 100,
        overallSeverity: status.severity,
      };
    }

    return {
      monthlyBudget: status.limit,
      totalSpent: Math.round(status.spent * 100) / 100,
      remaining: Math.round(status.remaining * 100) / 100,
      percentageUsed: Math.round(status.percentage * 10) / 10,
      severity: status.severity,
      byCategory: summaries.map((item) => ({
        category: item.category,
        total: Math.round(item.total * 100) / 100,
        count: item.count,
        percentage: Math.round(item.percentage * 10) / 10,
      })),
    };
  }

  async addExpenseAsync(expense: Omit<Expense, 'id'>): Promise<Expense> {
    if (!Number.isFinite(expense.amount) || expense.amount <= 0) {
      throw new Error('Expense amount must be greater than 0.');
    }

    const payload = {
      ...expense,
      amount: Math.round(expense.amount * 100) / 100,
      note: expense.note.trim() || `${expense.category} expense`,
    };

    this._error.set(null);
    return firstValueFrom(
      this.http.post<Expense>(`${this.apiBase}/expenses`, payload).pipe(
        tap((created) => {
          this._expenses.update((current) => [created, ...current]);
        }),
      ),
    );
  }

  addExpense(expense: Omit<Expense, 'id'>): void {
    if (!Number.isFinite(expense.amount) || expense.amount <= 0) {
      return;
    }

    this.addExpenseAsync(expense).catch(() => {
      this._error.set('Failed to save expense to the backend.');
    });
  }

  removeExpense(id: string): void {
    this._error.set(null);
    this.http
      .delete(`${this.apiBase}/expenses/${encodeURIComponent(id)}`)
      .subscribe({
        next: () => {
          this._expenses.update((current) =>
            current.filter((e) => e.id !== id),
          );
        },
        error: () => {
          this._error.set('Failed to delete expense from the backend.');
        },
      });
  }

  async updateBudgetAsync(limit: number): Promise<number> {
    if (!Number.isFinite(limit) || limit <= 0) {
      throw new Error('Monthly budget must be greater than 0.');
    }

    const rounded = Math.round(limit * 100) / 100;
    this._error.set(null);
    const response = await firstValueFrom(
      this.http
        .put<BudgetResponse>(`${this.apiBase}/budget`, {
          monthlyBudget: rounded,
        })
        .pipe(
          tap(({ monthlyBudget }) => {
            this._monthlyBudget.set(monthlyBudget);
          }),
        ),
    );

    return response.monthlyBudget;
  }

  updateBudget(limit: number): void {
    if (!Number.isFinite(limit) || limit <= 0) {
      return;
    }

    this.updateBudgetAsync(limit).catch(() => {
      this._error.set('Failed to update monthly budget on the backend.');
    });
  }

  selectCategory(category: ExpenseCategory | 'All'): void {
    this._selectedCategory.set(category);
  }
}
