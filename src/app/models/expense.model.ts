export const EXPENSE_CATEGORIES = [
  'Food',
  'Transport',
  'Housing',
  'Utilities',
  'Entertainment',
  'Health',
  'Shopping',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Expense {
  id: string;
  amount: number;
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface CategorySummary {
  category: ExpenseCategory;
  total: number;
  count: number;
  percentage: number;
}

export type BudgetSeverity = 'ok' | 'warning' | 'exceeded';

export interface BudgetStatus {
  limit: number;
  spent: number;
  remaining: number;
  percentage: number;
  severity: BudgetSeverity;
}

export interface CategoryStyle {
  color: string;
  badgeClasses: string;
}

export const CATEGORY_STYLES: Record<ExpenseCategory, CategoryStyle> = {
  Food: {
    color: '#f97316',
    badgeClasses: 'bg-orange-100 text-orange-800 border-orange-200',
  },
  Transport: {
    color: '#3b82f6',
    badgeClasses: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  Housing: {
    color: '#6366f1',
    badgeClasses: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
  Utilities: {
    color: '#06b6d4',
    badgeClasses: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  },
  Entertainment: {
    color: '#ec4899',
    badgeClasses: 'bg-pink-100 text-pink-800 border-pink-200',
  },
  Health: {
    color: '#10b981',
    badgeClasses: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  Shopping: {
    color: '#a855f7',
    badgeClasses: 'bg-purple-100 text-purple-800 border-purple-200',
  },
  Other: {
    color: '#64748b',
    badgeClasses: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};
