import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CATEGORY_STYLES, CategorySummary, ExpenseCategory } from '../../models/expense.model';

interface DonutSegment {
  category: ExpenseCategory;
  color: string;
  dashArray: string;
  dashOffset: number;
  percentage: number;
  total: number;
  count: number;
}

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

@Component({
  selector: 'app-category-chart',
  imports: [CurrencyPipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="@container flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      aria-label="Spending by category"
    >
      <div class="flex items-center justify-between gap-2">
        <div>
          <h2 class="text-base font-semibold text-slate-900">Spending by Category</h2>
          <p class="text-xs text-slate-500">Click a category to filter expenses</p>
        </div>

        @if (selectedCategory() !== 'All') {
          <button
            type="button"
            class="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-200"
            (click)="categorySelect.emit('All')"
          >
            Clear filter
          </button>
        }
      </div>

      @if (segments().length === 0) {
        <div class="flex flex-1 items-center justify-center py-12 text-sm text-slate-500">
          No expenses recorded yet.
        </div>
      } @else {
        <div class="mt-5 grid flex-1 grid-cols-1 items-center gap-6 @md:grid-cols-[168px_1fr]">
          <div class="relative mx-auto h-40 w-40 shrink-0">
            <svg
              viewBox="0 0 140 140"
              class="h-full w-full -rotate-90"
              role="img"
              aria-label="Category spending donut chart"
            >
              <circle
                cx="70"
                cy="70"
                r="54"
                fill="none"
                stroke="#f1f5f9"
                stroke-width="18"
              />
              @for (segment of segments(); track segment.category) {
                <circle
                  cx="70"
                  cy="70"
                  r="54"
                  fill="none"
                  [attr.stroke]="segment.color"
                  stroke-width="18"
                  [attr.stroke-dasharray]="segment.dashArray"
                  [attr.stroke-dashoffset]="segment.dashOffset"
                  [class.opacity-30]="
                    selectedCategory() !== 'All' && selectedCategory() !== segment.category
                  "
                  class="cursor-pointer transition-opacity duration-200 hover:opacity-85"
                  (click)="toggleCategory(segment.category)"
                >
                  <title>
                    {{ segment.category }}: {{ segment.total | currency }} ({{
                      segment.percentage | number: '1.0-1'
                    }}%)
                  </title>
                </circle>
              }
            </svg>

            <div
              class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
            >
              <span class="text-[11px] font-medium tracking-wide text-slate-500 uppercase">
                Total
              </span>
              <span class="text-base font-bold text-slate-900 tabular-nums">
                {{ grandTotal() | currency }}
              </span>
            </div>
          </div>

          <ul class="space-y-2.5">
            @for (segment of segments(); track segment.category) {
              <li>
                <button
                  type="button"
                  class="w-full rounded-xl px-2.5 py-1.5 text-left transition hover:bg-slate-50"
                  [class.bg-slate-100]="selectedCategory() === segment.category"
                  [class.ring-1]="selectedCategory() === segment.category"
                  [class.ring-slate-300]="selectedCategory() === segment.category"
                  (click)="toggleCategory(segment.category)"
                >
                  <div class="flex items-center justify-between gap-2 text-sm">
                    <span class="flex items-center gap-2 font-medium text-slate-800">
                      <span
                        class="h-2.5 w-2.5 shrink-0 rounded-full"
                        [style.background-color]="segment.color"
                        aria-hidden="true"
                      ></span>
                      {{ segment.category }}
                      <span class="text-xs font-normal text-slate-400">
                        ({{ segment.count }})
                      </span>
                    </span>
                    <span class="font-semibold text-slate-900 tabular-nums">
                      {{ segment.total | currency }}
                    </span>
                  </div>

                  <div class="mt-1.5 flex items-center gap-2">
                    <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        class="h-full rounded-full transition-all duration-300"
                        [style.width.%]="segment.percentage"
                        [style.background-color]="segment.color"
                      ></div>
                    </div>
                    <span class="w-11 text-right text-xs text-slate-500 tabular-nums">
                      {{ segment.percentage | number: '1.0-1' }}%
                    </span>
                  </div>
                </button>
              </li>
            }
          </ul>
        </div>
      }
    </section>
  `,
})
export class CategoryChart {
  readonly summaries = input.required<CategorySummary[]>();
  readonly selectedCategory = input<ExpenseCategory | 'All'>('All');

  readonly categorySelect = output<ExpenseCategory | 'All'>();

  protected readonly grandTotal = computed(() =>
    this.summaries().reduce((sum, item) => sum + item.total, 0),
  );

  protected readonly segments = computed<DonutSegment[]>(() => {
    let accumulatedLength = 0;

    return this.summaries().map((summary) => {
      const length = (summary.percentage / 100) * CIRCUMFERENCE;
      const segment: DonutSegment = {
        category: summary.category,
        color: CATEGORY_STYLES[summary.category]?.color ?? CATEGORY_STYLES.Other.color,
        dashArray: `${Math.max(0, length - 1.5)} ${CIRCUMFERENCE}`,
        dashOffset: -accumulatedLength,
        percentage: summary.percentage,
        total: summary.total,
        count: summary.count,
      };
      accumulatedLength += length;
      return segment;
    });
  });

  protected toggleCategory(category: ExpenseCategory): void {
    const next = this.selectedCategory() === category ? 'All' : category;
    this.categorySelect.emit(next);
  }
}
