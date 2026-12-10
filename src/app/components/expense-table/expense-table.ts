import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { CATEGORY_STYLES, Expense, ExpenseCategory } from '../../models/expense.model';

type SortField = 'date' | 'category' | 'amount';
type SortDirection = 'asc' | 'desc';

@Component({
  selector: 'app-expense-table',
  imports: [CurrencyPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      aria-label="Expense table"
    >
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 class="text-base font-semibold text-slate-900">{{ title() }}</h2>
          <p class="text-xs text-slate-500">
            Showing {{ sortedExpenses().length }}
            {{ sortedExpenses().length === 1 ? 'expense' : 'expenses' }}
          </p>
        </div>

        <div class="text-right text-sm font-semibold text-slate-900 tabular-nums">
          Subtotal: {{ subtotal() | currency }}
        </div>
      </div>

      @if (sortedExpenses().length === 0) {
        <div class="px-5 py-12 text-center text-sm text-slate-500">
          No expenses match the current filter. Add one above to get started.
        </div>
      } @else {
        <div class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead class="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
              <tr>
                <th scope="col" class="px-5 py-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 hover:text-slate-800"
                    (click)="toggleSort('date')"
                  >
                    Date
                    <span class="text-[10px]">{{ sortIndicator('date') }}</span>
                  </button>
                </th>
                <th scope="col" class="px-5 py-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 hover:text-slate-800"
                    (click)="toggleSort('category')"
                  >
                    Category
                    <span class="text-[10px]">{{ sortIndicator('category') }}</span>
                  </button>
                </th>
                <th scope="col" class="px-5 py-3">Note</th>
                <th scope="col" class="px-5 py-3 text-right">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 hover:text-slate-800"
                    (click)="toggleSort('amount')"
                  >
                    Amount
                    <span class="text-[10px]">{{ sortIndicator('amount') }}</span>
                  </button>
                </th>
                <th scope="col" class="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>

            <tbody class="divide-y divide-slate-100 bg-white">
              @for (expense of sortedExpenses(); track expense.id) {
                <tr class="transition hover:bg-slate-50/80">
                  <td class="whitespace-nowrap px-5 py-3.5 text-slate-600 tabular-nums">
                    {{ expense.date | date: 'MMM d, y' }}
                  </td>
                  <td class="whitespace-nowrap px-5 py-3.5">
                    <span
                      class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium"
                      [class]="badgeClasses(expense.category)"
                    >
                      <span
                        class="h-1.5 w-1.5 rounded-full"
                        [style.background-color]="categoryColor(expense.category)"
                        aria-hidden="true"
                      ></span>
                      {{ expense.category }}
                    </span>
                  </td>
                  <td class="max-w-md px-5 py-3.5 text-slate-800">
                    {{ expense.note }}
                  </td>
                  <td class="whitespace-nowrap px-5 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                    {{ expense.amount | currency }}
                  </td>
                  <td class="whitespace-nowrap px-5 py-3.5 text-right">
                    <button
                      type="button"
                      class="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                      (click)="deleteExpense.emit(expense.id)"
                      [attr.aria-label]="'Delete expense ' + expense.note"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
})
export class ExpenseTable {
  readonly expenses = input.required<Expense[]>();
  readonly title = input<string>('All Expenses');

  readonly deleteExpense = output<string>();

  protected readonly sortField = signal<SortField>('date');
  protected readonly sortDirection = signal<SortDirection>('desc');

  protected readonly subtotal = computed(() =>
    this.expenses().reduce((sum, item) => sum + item.amount, 0),
  );

  protected readonly sortedExpenses = computed(() => {
    const field = this.sortField();
    const dir = this.sortDirection() === 'asc' ? 1 : -1;

    return [...this.expenses()].sort((a, b) => {
      switch (field) {
        case 'amount':
          return (a.amount - b.amount) * dir;
        case 'category':
          return a.category.localeCompare(b.category) * dir;
        case 'date':
        default:
          return a.date.localeCompare(b.date) * dir;
      }
    });
  });

  protected toggleSort(field: SortField): void {
    if (this.sortField() === field) {
      this.sortDirection.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortField.set(field);
      this.sortDirection.set(field === 'category' ? 'asc' : 'desc');
    }
  }

  protected sortIndicator(field: SortField): string {
    if (this.sortField() !== field) return '↕';
    return this.sortDirection() === 'asc' ? '↑' : '↓';
  }

  protected badgeClasses(category: ExpenseCategory): string {
    return CATEGORY_STYLES[category]?.badgeClasses ?? CATEGORY_STYLES.Other.badgeClasses;
  }

  protected categoryColor(category: ExpenseCategory): string {
    return CATEGORY_STYLES[category]?.color ?? CATEGORY_STYLES.Other.color;
  }
}
