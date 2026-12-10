import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExpenseCard } from '../../components/expense-card/expense-card';
import { ExpenseTable } from '../../components/expense-table/expense-table';
import { ExpenseService } from '../../services/expense.service';

@Component({
  selector: 'app-expenses-page',
  imports: [RouterLink, ExpenseTable, ExpenseCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-xl font-bold tracking-tight text-slate-900">Expenses</h2>
          <p class="text-sm text-slate-500">
            Filter, sort, and manage all recorded expenses.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <div
            class="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-medium"
            role="group"
            aria-label="Layout mode"
          >
            <button
              type="button"
              class="rounded-lg px-2.5 py-1 transition"
              [class]="
                viewMode() === 'table'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              "
              (click)="viewMode.set('table')"
            >
              Table
            </button>
            <button
              type="button"
              class="rounded-lg px-2.5 py-1 transition"
              [class]="
                viewMode() === 'cards'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              "
              (click)="viewMode.set('cards')"
            >
              Cards
            </button>
          </div>

          <a
            routerLink="/add"
            class="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            + Add Expense
          </a>
        </div>
      </div>

      <div
        class="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filter expenses by category"
      >
        <button
          type="button"
          class="rounded-full px-3 py-1 text-xs font-medium transition"
          [class]="
            expenseService.selectedCategory() === 'All'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
          "
          (click)="expenseService.selectCategory('All')"
        >
          All ({{ expenseService.expenses().length }})
        </button>

        @for (summary of expenseService.categorySummaries(); track summary.category) {
          <button
            type="button"
            class="rounded-full px-3 py-1 text-xs font-medium transition"
            [class]="
              expenseService.selectedCategory() === summary.category
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            "
            (click)="expenseService.selectCategory(summary.category)"
          >
            {{ summary.category }} ({{ summary.count }})
          </button>
        }
      </div>

      @if (viewMode() === 'table') {
        <app-expense-table
          [expenses]="expenseService.filteredExpenses()"
          [title]="tableTitle()"
          (deleteExpense)="expenseService.removeExpense($event)"
        />
      } @else {
        @if (expenseService.filteredExpenses().length === 0) {
          <div
            class="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500 shadow-sm"
          >
            No expenses match the current filter.
          </div>
        } @else {
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            @for (expense of expenseService.filteredExpenses(); track expense.id) {
              <app-expense-card
                [amount]="expense.amount"
                [category]="expense.category"
                [date]="expense.date"
                [note]="expense.note"
                [removable]="true"
                (remove)="expenseService.removeExpense(expense.id)"
              />
            }
          </div>
        }
      }
    </div>
  `,
})
export class ExpensesPage {
  protected readonly expenseService = inject(ExpenseService);
  protected readonly viewMode = signal<'table' | 'cards'>('table');

  protected readonly tableTitle = computed(() => {
    const selected = this.expenseService.selectedCategory();
    return selected === 'All' ? 'All Expenses' : `${selected} Expenses`;
  });
}
