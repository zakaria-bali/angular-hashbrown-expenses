import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'dashboard',
  },
  {
    path: 'dashboard',
    title: 'Overview · Expense Tracker',
    loadComponent: () =>
      import('./pages/dashboard/dashboard-page').then((m) => m.DashboardPage),
  },
  {
    path: 'expenses',
    title: 'Expenses · Expense Tracker',
    loadComponent: () =>
      import('./pages/expenses/expenses-page').then((m) => m.ExpensesPage),
  },
  {
    path: 'analytics',
    title: 'Analytics · Expense Tracker',
    loadComponent: () =>
      import('./pages/analytics/analytics-page').then((m) => m.AnalyticsPage),
  },
  {
    path: 'add',
    title: 'Add Expense · Expense Tracker',
    loadComponent: () =>
      import('./pages/add-expense/add-expense-page').then((m) => m.AddExpensePage),
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];
