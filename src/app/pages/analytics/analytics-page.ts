import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { BudgetAlert } from '../../components/budget-alert/budget-alert';
import { CategoryChart } from '../../components/category-chart/category-chart';
import { ExpenseTable } from '../../components/expense-table/expense-table';
import { ExpenseService } from '../../services/expense.service';

@Component({
  selector: 'app-analytics-page',
  imports: [BudgetAlert, CategoryChart, ExpenseTable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div>
        <h2 class="text-xl font-bold tracking-tight text-slate-900">Budget & Analytics</h2>
        <p class="text-sm text-slate-500">
          Inspect spending distribution by category and adjust your monthly budget target.
        </p>
      </div>

      <app-budget-alert
        [spent]="expenseService.totalSpent()"
        [budget]="expenseService.monthlyBudget()"
      />

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div class="lg:col-span-5">
          <app-category-chart
            [summaries]="expenseService.categorySummaries()"
            [selectedCategory]="expenseService.selectedCategory()"
            (categorySelect)="expenseService.selectCategory($event)"
          />
        </div>

        <div class="lg:col-span-7">
          <app-expense-table
            [expenses]="expenseService.filteredExpenses()"
            [title]="tableTitle()"
            (deleteExpense)="expenseService.removeExpense($event)"
          />
        </div>
      </div>
    </div>
  `,
})
export class AnalyticsPage {
  protected readonly expenseService = inject(ExpenseService);

  protected readonly tableTitle = computed(() => {
    const selected = this.expenseService.selectedCategory();
    return selected === 'All' ? 'All Category Breakdown' : `${selected} Breakdown`;
  });
}
