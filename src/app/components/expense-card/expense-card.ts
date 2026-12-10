import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CATEGORY_STYLES, ExpenseCategory } from '../../models/expense.model';

@Component({
  selector: 'app-expense-card',
  imports: [CurrencyPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      class="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 hover:shadow-md"
    >
      <div class="flex items-start justify-between gap-2">
        <span
          class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium"
          [class]="categoryStyle().badgeClasses"
        >
          <span
            class="h-2 w-2 rounded-full"
            [style.background-color]="categoryStyle().color"
            aria-hidden="true"
          ></span>
          {{ category() }}
        </span>

        <span class="text-xs font-medium text-slate-500">
          {{ date() | date: 'MMM d, y' }}
        </span>
      </div>

      <div class="mt-3">
        <p class="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {{ amount() | currency }}
        </p>
        <p class="mt-1 line-clamp-2 text-sm text-slate-600">
          {{ note() }}
        </p>
      </div>

      @if (removable()) {
        <div class="mt-3 flex justify-end border-t border-slate-100 pt-2.5">
          <button
            type="button"
            class="rounded-lg px-2 py-1 text-xs font-medium text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
            (click)="remove.emit()"
            [attr.aria-label]="'Remove expense ' + note()"
          >
            Remove
          </button>
        </div>
      }
    </article>
  `,
})
export class ExpenseCard {
  readonly amount = input.required<number>();
  readonly category = input.required<ExpenseCategory>();
  readonly date = input.required<string>();
  readonly note = input.required<string>();
  readonly removable = input<boolean>(false);

  readonly remove = output<void>();

  protected readonly categoryStyle = computed(
    () => CATEGORY_STYLES[this.category()] ?? CATEGORY_STYLES.Other,
  );
}
