import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { BudgetSeverity } from '../../models/expense.model';

@Component({
  selector: 'app-budget-alert',
  imports: [CurrencyPipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="rounded-2xl border p-4 shadow-sm transition-colors"
      [class]="containerClasses()"
      [attr.role]="severity() === 'ok' ? 'status' : 'alert'"
      aria-label="Monthly budget status"
    >
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="flex items-start gap-3">
          <span
            class="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold"
            [class]="iconClasses()"
            aria-hidden="true"
          >
            @switch (severity()) {
              @case ('exceeded') {
                !
              }
              @case ('warning') {
                ▲
              }
              @default {
                ✓
              }
            }
          </span>
          <div>
            <h2 class="text-sm font-semibold tracking-tight">{{ heading() }}</h2>
            <p class="mt-0.5 text-sm opacity-90">{{ message() }}</p>
          </div>
        </div>

        <div class="text-right">
          <div class="text-lg font-bold tabular-nums">
            {{ spent() | currency }}
            <span class="text-sm font-normal opacity-75">
              / {{ budget() | currency }}
            </span>
          </div>
          <div class="text-xs font-medium tabular-nums opacity-80">
            {{ percentage() | number: '1.0-1' }}% of budget used
          </div>
        </div>
      </div>

      <div
        class="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-black/10"
        role="progressbar"
        [attr.aria-valuenow]="clampedPercentage()"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div
          class="h-full rounded-full transition-all duration-300"
          [class]="barClasses()"
          [style.width.%]="clampedPercentage()"
        ></div>
      </div>
    </section>
  `,
})
export class BudgetAlert {
  readonly spent = input.required<number>();
  readonly budget = input.required<number>();
  readonly warningThreshold = input<number>(80);

  protected readonly percentage = computed(() => {
    const limit = this.budget();
    return limit > 0 ? (this.spent() / limit) * 100 : 0;
  });

  protected readonly clampedPercentage = computed(() =>
    Math.min(100, Math.max(0, this.percentage())),
  );

  protected readonly severity = computed<BudgetSeverity>(() => {
    const pct = this.percentage();
    if (pct > 100) return 'exceeded';
    if (pct >= this.warningThreshold()) return 'warning';
    return 'ok';
  });

  protected readonly heading = computed(() => {
    switch (this.severity()) {
      case 'exceeded':
        return 'Monthly budget exceeded';
      case 'warning':
        return 'Approaching monthly budget limit';
      default:
        return 'Budget on track';
    }
  });

  protected readonly message = computed(() => {
    const diff = this.budget() - this.spent();
    const formatted = Math.abs(diff).toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
    });

    switch (this.severity()) {
      case 'exceeded':
        return `You are ${formatted} over your monthly spending limit.`;
      case 'warning':
        return `Only ${formatted} remaining before you hit your monthly limit.`;
      default:
        return `You have ${formatted} remaining in your monthly budget.`;
    }
  });

  protected readonly containerClasses = computed(() => {
    switch (this.severity()) {
      case 'exceeded':
        return 'border-rose-200 bg-rose-50 text-rose-950';
      case 'warning':
        return 'border-amber-200 bg-amber-50 text-amber-950';
      default:
        return 'border-emerald-200 bg-emerald-50 text-emerald-950';
    }
  });

  protected readonly iconClasses = computed(() => {
    switch (this.severity()) {
      case 'exceeded':
        return 'bg-rose-600 text-white';
      case 'warning':
        return 'bg-amber-500 text-white';
      default:
        return 'bg-emerald-600 text-white';
    }
  });

  protected readonly barClasses = computed(() => {
    switch (this.severity()) {
      case 'exceeded':
        return 'bg-rose-600';
      case 'warning':
        return 'bg-amber-500';
      default:
        return 'bg-emerald-600';
    }
  });
}
