import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { createTool } from '@hashbrownai/angular';
import { s } from '@hashbrownai/core';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../models/expense.model';
import { ExpenseDraftService } from '../services/expense-draft.service';
import { ExpenseService } from '../services/expense.service';

const APP_PAGES = ['dashboard', 'expenses', 'analytics', 'add'] as const;

export const navigateToTool = createTool({
  name: 'navigateTo',
  description:
    'Navigate the main Expense Tracker application to a specific page (dashboard, expenses, analytics, or add) and optionally filter by category.',
  schema: s.object('Navigation target in the Expense Tracker app', {
    page: s.enumeration(
      'Destination route: "dashboard" (overview), "expenses" (full expense listing), "analytics" (category chart & budget breakdown), or "add" (add expense form)',
      [...APP_PAGES],
    ),
    category: s.anyOf([
      s.enumeration(
        'Optional category filter to apply on the destination page, or "All" to clear filtering. Pass null to keep current filter.',
        ['All', ...EXPENSE_CATEGORIES],
      ),
      s.nullish(),
    ]),
  }),
  handler: async ({ page, category }) => {
    const router = inject(Router);
    const expenseService = inject(ExpenseService);

    if (category) {
      expenseService.selectCategory(category as ExpenseCategory | 'All');
    }

    await router.navigate([`/${page}`]);

    return {
      navigatedTo: `/${page}`,
      selectedCategory: expenseService.selectedCategory(),
    };
  },
});

export const getExpensesTool = createTool({
  name: 'getExpenses',
  description:
    'Navigate the app to the Expenses page, filter by optional category, and retrieve recorded expenses optionally filtered by month (YYYY-MM or month name like "November") and/or category.',
  schema: s.object('Filter parameters for retrieving expenses', {
    month: s.anyOf([
      s.string(
        'Month filter in YYYY-MM format (e.g. "2026-11") or month name (e.g. "November"). Pass null for all months.',
      ),
      s.nullish(),
    ]),
    category: s.anyOf([
      s.enumeration(
        'Expense category to filter by. Pass null for all categories.',
        [...EXPENSE_CATEGORIES],
      ),
      s.nullish(),
    ]),
  }),
  handler: async ({ month, category }) => {
    const expenseService = inject(ExpenseService);
    const router = inject(Router);

    expenseService.selectCategory(category ?? 'All');
    await router.navigate(['/expenses']);

    const expenses = expenseService.getExpensesByFilter({ month, category });
    const totalAmount =
      Math.round(expenses.reduce((sum, item) => sum + item.amount, 0) * 100) /
      100;

    const categoryTotals = new Map<string, { total: number; count: number }>();
    for (const expense of expenses) {
      const current = categoryTotals.get(expense.category) ?? {
        total: 0,
        count: 0,
      };
      categoryTotals.set(expense.category, {
        total: current.total + expense.amount,
        count: current.count + 1,
      });
    }

    const byCategory = Array.from(categoryTotals.entries())
      .map(([cat, { total, count }]) => ({
        category: cat,
        total: Math.round(total * 100) / 100,
        count,
        percentage:
          totalAmount > 0 ? Math.round((total / totalAmount) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.total - a.total);

    return {
      navigatedTo: '/expenses',
      filters: {
        month: month ?? null,
        category: category ?? null,
      },
      count: expenses.length,
      totalAmount,
      byCategory,
      expenses,
    };
  },
});

export const addExpenseTool = createTool({
  name: 'addExpense',
  description:
    'Navigate the app to the Add Expense page, visibly populate the form fields, and save the new expense to the Expense Tracker database.',
  schema: s.object('Expense details to record', {
    amount: s.number('Positive numeric amount of the expense'),
    category: s.enumeration('Best-matching expense category', [
      ...EXPENSE_CATEGORIES,
    ]),
    date: s.string('Expense date in YYYY-MM-DD format'),
    note: s.string(
      'Short human-readable description for the expense (include any mentioned currency, e.g. "Groceries (45 dirhams)")',
    ),
  }),
  handler: async ({ amount, category, date, note }) => {
    const expenseService = inject(ExpenseService);
    const draftService = inject(ExpenseDraftService);
    const router = inject(Router);

    const normalizedNote = note.trim() || `${category} expense`;
    draftService.fillFromAi(
      { amount, category, date, note: normalizedNote },
      'filled',
    );

    const [, created] = await Promise.all([
      router.navigate(['/add']),
      expenseService.addExpenseAsync({
        amount,
        category,
        date,
        note: normalizedNote,
      }),
    ]);

    draftService.fillFromAi(
      {
        amount: created.amount,
        category: created.category,
        date: created.date,
        note: created.note,
      },
      'saved',
      created,
    );

    return {
      navigatedTo: '/add',
      saved: true,
      expense: created,
    };
  },
});

export const getBudgetTool = createTool({
  name: 'getBudget',
  description:
    'Navigate the app to the Analytics & Budget page and return the monthly budget limit, total spending, remaining amount, status, and spending breakdown by category.',
  schema: s.object('Budget query parameters', {
    category: s.anyOf([
      s.enumeration(
        'Optional category to inspect budget share for. Pass null for overall budget.',
        [...EXPENSE_CATEGORIES],
      ),
      s.nullish(),
    ]),
  }),
  handler: async ({ category }) => {
    const expenseService = inject(ExpenseService);
    const router = inject(Router);

    expenseService.selectCategory(category ?? 'All');
    await router.navigate(['/analytics']);

    return {
      navigatedTo: '/analytics',
      ...expenseService.getBudgetSummary(category),
    };
  },
});

export const updateBudgetTool = createTool({
  name: 'updateBudget',
  description:
    'Update the monthly budget limit in the database and navigate to the Analytics & Budget page to show the updated budget alert.',
  schema: s.object('Updated monthly budget settings', {
    monthlyBudget: s.number('New positive monthly budget limit'),
  }),
  handler: async ({ monthlyBudget }) => {
    const expenseService = inject(ExpenseService);
    const router = inject(Router);

    const updated = await expenseService.updateBudgetAsync(monthlyBudget);
    await router.navigate(['/analytics']);

    return {
      navigatedTo: '/analytics',
      monthlyBudget: updated,
      status: expenseService.budgetStatus(),
    };
  },
});

export const expenseTools = [
  navigateToTool,
  getExpensesTool,
  addExpenseTool,
  getBudgetTool,
  updateBudgetTool,
];
