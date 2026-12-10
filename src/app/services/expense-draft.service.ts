import { Injectable, signal } from '@angular/core';
import { Expense, ExpenseCategory } from '../models/expense.model';

@Injectable({ providedIn: 'root' })
export class ExpenseDraftService {
  readonly amount = signal<number | null>(null);
  readonly category = signal<ExpenseCategory>('Food');
  readonly date = signal<string>(new Date().toISOString().slice(0, 10));
  readonly note = signal<string>('');
  readonly aiStatus = signal<'idle' | 'filled' | 'saved'>('idle');
  readonly lastSavedExpense = signal<Expense | null>(null);

  fillFromAi(
    fields: {
      amount: number;
      category: ExpenseCategory;
      date: string;
      note: string;
    },
    status: 'filled' | 'saved' = 'filled',
    savedExpense: Expense | null = null,
  ): void {
    this.amount.set(fields.amount);
    this.category.set(fields.category);
    this.date.set(fields.date);
    this.note.set(fields.note);
    this.aiStatus.set(status);
    this.lastSavedExpense.set(savedExpense);
  }

  reset(): void {
    this.amount.set(null);
    this.category.set('Food');
    this.date.set(new Date().toISOString().slice(0, 10));
    this.note.set('');
    this.aiStatus.set('idle');
    this.lastSavedExpense.set(null);
  }
}
