import { s } from '@hashbrownai/core';
import { EXPENSE_CATEGORIES } from '../models/expense.model';

export const parsedExpenseSchema = s.object(
  'Structured expense fields extracted from natural language text',
  {
    amount: s.number('Positive numeric expense amount'),
    category: s.enumeration('Best-matching expense category', [
      ...EXPENSE_CATEGORIES,
    ]),
    date: s.string('Resolved expense date in YYYY-MM-DD format'),
    note: s.string(
      'Short, clean human-readable description of the expense (preserve currency if mentioned)',
    ),
  },
);

export type ParsedExpense = s.Infer<typeof parsedExpenseSchema>;
