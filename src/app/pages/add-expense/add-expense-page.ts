import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { structuredCompletionResource } from '@hashbrownai/angular';
import { parsedExpenseSchema } from '../../ai/expense.schema';
import { ExpenseCard } from '../../components/expense-card/expense-card';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../../models/expense.model';
import { ExpenseDraftService } from '../../services/expense-draft.service';
import { ExpenseService } from '../../services/expense.service';

const QUICK_EXAMPLES = [
  'taxi 80 last friday',
  'coffee and croissant 12.50 this morning',
  'electricity bill 115 yesterday',
  '45 dirhams groceries on dec 1',
];

@Component({
  selector: 'app-add-expense-page',
  imports: [FormsModule, RouterLink, ExpenseCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-xl font-bold tracking-tight text-slate-900">Add Expense</h2>
          <p class="text-sm text-slate-500">
            Describe an expense in plain language for AI auto-fill, or enter the fields manually.
          </p>
        </div>

        @if (draft.aiStatus() === 'saved') {
          <div
            role="status"
            class="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900"
          >
            <span>✓ Saved by AI Assistant</span>
            <a
              routerLink="/expenses"
              class="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white transition hover:bg-emerald-700"
            >
              View in Expenses →
            </a>
            <button
              type="button"
              class="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-semibold text-emerald-800 transition hover:bg-emerald-100"
              (click)="draft.reset()"
            >
              Clear Form
            </button>
          </div>
        }
      </div>

      <!-- Structured Output Quick Fill -->
      <section
        class="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-white p-5 shadow-sm"
        aria-label="Quick fill expense with AI"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-semibold text-slate-900">
              Quick Fill with AI
              <span
                class="ml-1.5 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
              >
                structuredCompletionResource
              </span>
            </h3>
            <p class="mt-0.5 text-xs text-slate-600">
              Type a short phrase like <em>"taxi 80 last friday"</em> and Gemini extracts typed
              fields using Skillet <code>s.object(...)</code>.
            </p>
          </div>

          @if (parsedExpense.isLoading()) {
            <span
              role="status"
              class="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700"
            >
              <span
                class="h-2 w-2 animate-pulse rounded-full bg-indigo-500"
                aria-hidden="true"
              ></span>
              Parsing fields…
            </span>
          } @else if (draft.aiStatus() === 'filled') {
            <span
              role="status"
              class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
            >
              ✓ Fields filled — review &amp; save
            </span>
          }
        </div>

        <form class="mt-3 flex flex-wrap items-center gap-2" (ngSubmit)="parseQuickText()">
          <label for="quick-expense-text" class="sr-only">Describe expense</label>
          <input
            id="quick-expense-text"
            name="quickText"
            type="text"
            autocomplete="off"
            placeholder='e.g. "taxi 80 last friday"'
            class="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-50"
            [disabled]="parsedExpense.isLoading()"
            [ngModel]="quickDraft()"
            (ngModelChange)="quickDraft.set($event)"
          />

          @if (parsedExpense.isLoading()) {
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              (click)="parsedExpense.stop()"
            >
              Stop
            </button>
          } @else {
            <button
              type="submit"
              class="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              [disabled]="!quickDraft().trim()"
            >
              Fill Form
            </button>
          }
        </form>

        <div class="mt-3 flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] font-medium text-slate-500">Try:</span>
          @for (example of quickExamples; track example) {
            <button
              type="button"
              class="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
              [disabled]="parsedExpense.isLoading()"
              (click)="tryExample(example)"
            >
              {{ example }}
            </button>
          }
        </div>

        @if (parseError()) {
          <div
            role="alert"
            class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
          >
            <span>{{ parseError() }}</span>
            <button
              type="button"
              class="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-rose-700"
              (click)="parsedExpense.reload()"
            >
              Retry
            </button>
          </div>
        }
      </section>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors lg:col-span-7"
          [class.ring-2]="draft.aiStatus() !== 'idle'"
          [class.ring-emerald-200]="draft.aiStatus() !== 'idle'"
          aria-label="New expense form"
        >
          <form class="space-y-4" (ngSubmit)="submitExpense()">
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label for="expense-amount" class="block text-xs font-medium text-slate-600">
                  Amount ($)
                </label>
                <input
                  id="expense-amount"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="0.00"
                  required
                  class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  [ngModel]="draft.amount()"
                  (ngModelChange)="onManualAmount($event)"
                />
              </div>

              <div>
                <label for="expense-category" class="block text-xs font-medium text-slate-600">
                  Category
                </label>
                <select
                  id="expense-category"
                  name="category"
                  class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  [ngModel]="draft.category()"
                  (ngModelChange)="onManualCategory($event)"
                >
                  @for (cat of categories; track cat) {
                    <option [value]="cat">{{ cat }}</option>
                  }
                </select>
              </div>
            </div>

            <div>
              <label for="expense-date" class="block text-xs font-medium text-slate-600">
                Date
              </label>
              <input
                id="expense-date"
                name="date"
                type="date"
                required
                class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                [ngModel]="draft.date()"
                (ngModelChange)="onManualDate($event)"
              />
            </div>

            <div>
              <label for="expense-note" class="block text-xs font-medium text-slate-600">
                Note
              </label>
              <input
                id="expense-note"
                name="note"
                type="text"
                placeholder="What was this expense for?"
                class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                [ngModel]="draft.note()"
                (ngModelChange)="onManualNote($event)"
              />
            </div>

            @if (formError()) {
              <p role="alert" class="text-xs font-medium text-rose-600">
                {{ formError() }}
              </p>
            }

            <div class="flex flex-wrap items-center justify-end gap-3 pt-2">
              <a
                routerLink="/expenses"
                class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                Cancel
              </a>
              <button
                type="submit"
                class="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:outline-none"
              >
                Save Expense
              </button>
            </div>
          </form>
        </section>

        <aside class="space-y-3 lg:col-span-5">
          <h3 class="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Live Card Preview
          </h3>
          <app-expense-card
            [amount]="draft.amount() ?? 0"
            [category]="draft.category()"
            [date]="draft.date()"
            [note]="draft.note() || draft.category() + ' expense'"
          />
        </aside>
      </div>
    </div>
  `,
})
export class AddExpensePage {
  private readonly expenseService = inject(ExpenseService);
  protected readonly draft = inject(ExpenseDraftService);
  private readonly router = inject(Router);

  protected readonly categories = EXPENSE_CATEGORIES;
  protected readonly quickExamples = QUICK_EXAMPLES;

  protected readonly quickDraft = signal('');
  private readonly parseInput = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);

  private readonly todayContext = (() => {
    const now = new Date();
    const weekday = now.toLocaleDateString('en-US', { weekday: 'long' });
    const iso = now.toISOString().slice(0, 10);
    return `${weekday}, ${iso}`;
  })();

  protected readonly parsedExpense = structuredCompletionResource({
    input: this.parseInput,
    schema: parsedExpenseSchema,
    system: [
      'Extract structured expense fields from the user input text.',
      `Today is ${this.todayContext}.`,
      'Resolve relative dates accurately (for example "yesterday", "last friday", "this morning", "on dec 1") into YYYY-MM-DD format.',
      `Choose the single best matching category from: ${EXPENSE_CATEGORIES.join(', ')}.`,
      'Extract the numeric amount as a positive number and write a clean, concise note (preserving any currency word like dirhams if mentioned).',
    ].join(' '),
  });

  protected readonly parseError = computed(() => {
    const err =
      this.parsedExpense.error() ??
      this.parsedExpense.sendingError() ??
      this.parsedExpense.generatingError();
    if (!err) return null;
    return err instanceof Error
      ? err.message
      : 'Could not parse expense text. Check that the backend and GEMINI_API_KEY are configured.';
  });

  constructor() {
    effect(() => {
      if (!this.parsedExpense.hasValue()) {
        return;
      }

      const parsed = this.parsedExpense.value();
      if (!parsed) {
        return;
      }

      this.draft.fillFromAi(
        {
          amount:
            Number.isFinite(parsed.amount) && parsed.amount > 0
              ? Math.round(parsed.amount * 100) / 100
              : (this.draft.amount() ?? 0),
          category: EXPENSE_CATEGORIES.includes(parsed.category)
            ? parsed.category
            : this.draft.category(),
          date: /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
            ? parsed.date
            : this.draft.date(),
          note: parsed.note || this.draft.note(),
        },
        'filled',
      );

      this.formError.set(null);
    });
  }

  protected onManualAmount(value: string | number | null): void {
    this.draft.amount.set(value === '' || value === null ? null : +value);
    if (this.draft.aiStatus() === 'saved') this.draft.aiStatus.set('idle');
  }

  protected onManualCategory(value: ExpenseCategory): void {
    this.draft.category.set(value);
    if (this.draft.aiStatus() === 'saved') this.draft.aiStatus.set('idle');
  }

  protected onManualDate(value: string): void {
    this.draft.date.set(value);
    if (this.draft.aiStatus() === 'saved') this.draft.aiStatus.set('idle');
  }

  protected onManualNote(value: string): void {
    this.draft.note.set(value);
    if (this.draft.aiStatus() === 'saved') this.draft.aiStatus.set('idle');
  }

  protected parseQuickText(): void {
    const text = this.quickDraft().trim();
    if (!text || this.parsedExpense.isLoading()) {
      return;
    }

    this.draft.aiStatus.set('idle');
    if (this.parseInput() === text) {
      this.parsedExpense.reload();
    } else {
      this.parseInput.set(text);
    }
  }

  protected tryExample(example: string): void {
    this.quickDraft.set(example);
    this.parseQuickText();
  }

  protected submitExpense(): void {
    const amount = this.draft.amount();
    if (amount === null || !Number.isFinite(amount) || amount <= 0) {
      this.formError.set('Please enter a valid amount greater than 0.');
      return;
    }

    const date = this.draft.date();
    if (!date) {
      this.formError.set('Please choose a date.');
      return;
    }

    this.formError.set(null);
    this.expenseService.addExpense({
      amount,
      category: this.draft.category(),
      date,
      note: this.draft.note(),
    });

    this.draft.reset();
    this.router.navigate(['/expenses']);
  }
}
