import { exposeComponent, exposeMarkdown } from '@hashbrownai/angular';
import { s } from '@hashbrownai/core';
import { BudgetAlert } from '../components/budget-alert/budget-alert';
import { CategoryChart } from '../components/category-chart/category-chart';
import { ExpenseCard } from '../components/expense-card/expense-card';
import { ExpenseTable } from '../components/expense-table/expense-table';
import { EXPENSE_CATEGORIES } from '../models/expense.model';

const categoryEnum = () =>
  s.enumeration('Expense category', [...EXPENSE_CATEGORIES]);

export const expenseUiComponents = [
  exposeMarkdown({
    name: 'Markdown',
    description:
      'Render concise explanatory text, short summaries, or follow-up answers in Markdown. Prefer visual components (CategoryChart, BudgetAlert, ExpenseTable, ExpenseCard) whenever showing expense data, and pair them with brief Markdown commentary when helpful.',
    className:
      'rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 leading-relaxed shadow-xs space-y-2',
  }),

  exposeComponent(CategoryChart, {
    name: 'CategoryChart',
    description:
      'Render an interactive spending-by-category donut chart and percentage bar breakdown. Use this whenever the user asks to see spending by category, category breakdown, or a visual summary of categories. Populate summaries from getExpenses or getBudget tool results.',
    input: {
      summaries: s.array(
        'Spending breakdown per category, sorted from highest to lowest total',
        s.object('Category spending summary', {
          category: categoryEnum(),
          total: s.number('Total amount spent in this category'),
          count: s.number('Number of expenses in this category'),
          percentage: s.number('Percentage share of total spending (0 to 100)'),
        }),
      ),
    },
    children: false,
  }),

  exposeComponent(BudgetAlert, {
    name: 'BudgetAlert',
    description:
      'Render the monthly budget status banner with progress bar, remaining or over-budget amount, and severity indicator. Use this when the user asks about their budget status, how much budget is left, or after adding an expense to show updated budget progress.',
    input: {
      spent: s.number('Total amount spent'),
      budget: s.number('Monthly budget limit'),
    },
    children: false,
  }),

  exposeComponent(ExpenseCard, {
    name: 'ExpenseCard',
    description:
      'Render a single highlighted expense card. Use this to confirm a newly added expense or highlight one notable/largest expense. For 3 or more expenses, prefer ExpenseTable instead.',
    input: {
      amount: s.number('Numeric amount of the expense'),
      category: categoryEnum(),
      date: s.string('Expense date in YYYY-MM-DD format'),
      note: s.string('Short description or note for the expense'),
    },
    children: false,
  }),

  exposeComponent(ExpenseTable, {
    name: 'ExpenseTable',
    description:
      'Render a sortable table of expenses with date, category badge, note, amount, and subtotal. Use this when the user asks to list, show, or inspect multiple expenses (e.g. expenses in November or in a specific category).',
    input: {
      title: s.string(
        'Concise heading for the table (e.g. "November Transport Expenses")',
      ),
      expenses: s.array(
        'Expense rows to display',
        s.object('Expense row', {
          id: s.string('Expense id from tool result'),
          amount: s.number('Expense amount'),
          category: categoryEnum(),
          date: s.string('Expense date in YYYY-MM-DD format'),
          note: s.string('Expense description or note'),
        }),
      ),
    },
    children: false,
  }),
];
