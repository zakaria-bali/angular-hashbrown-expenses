import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BudgetAlert } from '../../components/budget-alert/budget-alert';
import { CategoryChart } from '../../components/category-chart/category-chart';
import { ExpenseCard } from '../../components/expense-card/expense-card';
import { ExpenseCategory } from '../../models/expense.model';
import { ExpenseService } from '../../services/expense.service';

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, BudgetAlert, CategoryChart, ExpenseCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <app-budget-alert
        [spent]="expenseService.totalSpent()"
        [budget]="expenseService.monthlyBudget()"
      />

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div class="lg:col-span-5">
          <app-category-chart
            [summaries]="expenseService.categorySummaries()"
            [selectedCategory]="expenseService.selectedCategory()"
            (categorySelect)="onCategorySelect($event)"
          />
        </div>

        <section
          class="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7"
        >
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-base font-semibold text-slate-900">Recent Expenses</h2>
              <p class="text-xs text-slate-500">
                Latest entries
                @if (expenseService.selectedCategory() !== 'All') {
                  in {{ expenseService.selectedCategory() }}
                }
              </p>
            </div>

            <a
              routerLink="/expenses"
              class="text-xs font-semibold text-indigo-600 transition hover:text-indigo-700"
            >
              View all ({{ expenseService.expenses().length }}) →
            </a>
          </div>

          @if (expenseService.recentExpenses().length === 0) {
            <div class="flex flex-1 flex-col items-center justify-center gap-3 py-12 text-sm text-slate-500">
              <p>No recent expenses to display.</p>
              <a
                routerLink="/add"
                class="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                Add your first expense
              </a>
            </div>
          } @else {
            <div class="mt-4 grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
              @for (expense of expenseService.recentExpenses(); track expense.id) {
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
        </section>
      </div>
    </div>
  `,
})
export class DashboardPage {
  protected readonly expenseService = inject(ExpenseService);

  protected onCategorySelect(category: ExpenseCategory | 'All'): void {
    this.expenseService.selectCategory(category);
  }
}
