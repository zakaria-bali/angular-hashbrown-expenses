import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RenderMessageComponent, uiChatResource } from '@hashbrownai/angular';
import { expenseUiComponents } from '../../ai/expense-ui.components';
import { expenseTools } from '../../tools/expense.tools';

const SUGGESTED_PROMPTS = [
  'Show me my spending by category',
  'How is my budget looking?',
  'Add 45 dirhams for groceries yesterday',
  'What did I spend on transport in November?',
];

@Component({
  selector: 'app-chat-popup',
  imports: [FormsModule, RenderMessageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    hb-render-message {
      display: flex;
      flex-direction: column;
      gap: 0.625rem;
      width: 100%;
    }
  `,
  template: `
    <div class="fixed right-5 bottom-5 z-50 flex flex-col items-end gap-3">
      @if (isOpen()) {
        <section
          class="flex max-h-[calc(100vh-6rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all duration-200"
          [class]="
            expanded()
              ? 'h-[640px] w-[calc(100vw-2.5rem)] sm:w-[620px]'
              : 'h-[560px] w-[calc(100vw-2.5rem)] sm:w-[440px]'
          "
          aria-label="AI Budget Assistant chat popup"
        >
          <!-- Popup Header -->
          <header
            class="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-4 py-3 text-white"
          >
            <div class="flex items-center gap-2.5">
              <span
                class="h-2.5 w-2.5 shrink-0 rounded-full"
                [class]="statusDotClasses()"
                aria-hidden="true"
              ></span>
              <div>
                <h2 class="text-sm font-semibold leading-tight">AI Budget Assistant</h2>
                <p class="text-[11px] text-slate-300">
                  {{ statusLabel() }} · Generative UI + Tools
                </p>
              </div>
            </div>

            <div class="flex items-center gap-1">
              @if (messages().length > 0 && !chat.isLoading()) {
                <button
                  type="button"
                  class="rounded-lg px-2 py-1 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                  (click)="clearChat()"
                  aria-label="Clear conversation"
                >
                  Clear
                </button>
              }

              <button
                type="button"
                class="hidden rounded-lg px-2 py-1 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white sm:inline-flex"
                (click)="toggleExpanded()"
                [attr.aria-label]="expanded() ? 'Use compact width' : 'Expand chat window'"
                [title]="expanded() ? 'Compact' : 'Expand'"
              >
                {{ expanded() ? '↙' : '↗' }}
              </button>

              <button
                type="button"
                class="rounded-lg px-2 py-1 text-sm font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
                (click)="close()"
                aria-label="Minimize chat popup"
                title="Minimize"
              >
                ✕
              </button>
            </div>
          </header>

          <!-- Messages -->
          <div class="flex-1 space-y-3.5 overflow-y-auto bg-slate-50/70 p-4">
            @if (messages().length === 0 && !chat.isLoading()) {
              <div class="flex h-full flex-col items-center justify-center py-6 text-center">
                <p class="text-sm font-medium text-slate-700">
                  Ask Ollama (qwen3.5:9b) to visualize, analyze, or add your expenses.
                </p>
                <p class="mt-1 text-xs text-slate-500">
                  Can render live <code>CategoryChart</code>, <code>BudgetAlert</code>,
                  <code>ExpenseCard</code> &amp; <code>ExpenseTable</code>
                </p>

                <div class="mt-4 flex flex-wrap justify-center gap-2">
                  @for (prompt of suggestedPrompts; track prompt) {
                    <button
                      type="button"
                      class="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
                      (click)="sendPrompt(prompt)"
                    >
                      {{ prompt }}
                    </button>
                  }
                </div>
              </div>
            } @else {
              @for (message of messages(); track $index) {
                @if (message.role === 'user') {
                  <div class="flex justify-end">
                    <div
                      class="max-w-[85%] rounded-2xl rounded-br-sm bg-indigo-600 px-3.5 py-2 text-sm text-white shadow-sm"
                    >
                      <p class="whitespace-pre-wrap">{{ message.content }}</p>
                    </div>
                  </div>
                } @else if (message.role === 'assistant') {
                  <div class="flex flex-col items-start gap-2">
                    @if (message.toolCalls.length > 0) {
                      <div class="flex flex-wrap gap-1.5">
                        @for (call of message.toolCalls; track call.toolCallId) {
                          <div
                            class="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-medium"
                            [class]="
                              call.status === 'pending'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : call.result.status === 'rejected'
                                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            "
                          >
                            <span aria-hidden="true">
                              @if (call.status === 'pending') {
                                ⋯
                              } @else if (call.result.status === 'rejected') {
                                !
                              } @else {
                                ✓
                              }
                            </span>
                            <span class="font-mono">{{ call.name }}</span>
                            <span class="max-w-[200px] truncate opacity-75">
                              {{ formatToolArgs(call.args) }}
                            </span>
                          </div>
                        }
                      </div>
                    }

                    @if (message.content?.ui?.length) {
                      <hb-render-message [message]="message" />
                    }
                  </div>
                }
              }

              @if (chat.isLoading() && !hasPendingToolCalls()) {
                <div class="flex justify-start">
                  <div
                    role="status"
                    class="rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-500"
                  >
                    Thinking &amp; rendering UI…
                  </div>
                </div>
              }
            }

            @if (errorMessage()) {
              <div
                role="alert"
                class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-900"
              >
                <span>{{ errorMessage() }}</span>
                <button
                  type="button"
                  class="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-rose-700"
                  (click)="chat.reload()"
                >
                  Retry
                </button>
              </div>
            }
          </div>

          <!-- Input Bar -->
          <form
            class="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
            (ngSubmit)="submit()"
          >
            <label for="chat-popup-input" class="sr-only">Ask a question</label>
            <input
              id="chat-popup-input"
              name="draft"
              type="text"
              autocomplete="off"
              placeholder="Show me my spending by category"
              class="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-50"
              [disabled]="chat.isLoading()"
              [ngModel]="draft()"
              (ngModelChange)="draft.set($event)"
            />

            @if (chat.isLoading()) {
              <button
                type="button"
                class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                (click)="chat.stop()"
              >
                Stop
              </button>
            } @else {
              <button
                type="submit"
                class="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                [disabled]="!draft().trim()"
              >
                Send
              </button>
            }
          </form>
        </section>
      }

      <!-- Floating Launcher Button -->
      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:outline-none"
        (click)="toggleOpen()"
        [attr.aria-expanded]="isOpen()"
        aria-label="Toggle AI Budget Assistant chat"
      >
        <span
          class="h-2.5 w-2.5 rounded-full"
          [class]="statusDotClasses()"
          aria-hidden="true"
        ></span>
        <span>{{ isOpen() ? 'Hide Chat' : 'AI Chat' }}</span>
        @if (!isOpen() && messages().length > 0) {
          <span class="rounded-full bg-indigo-500 px-2 py-0.5 text-[11px] font-bold text-white">
            {{ messages().length }}
          </span>
        }
      </button>
    </div>
  `,
})
export class ChatPopup {
  protected readonly suggestedPrompts = SUGGESTED_PROMPTS;
  protected readonly isOpen = signal(false);
  protected readonly expanded = signal(false);
  protected readonly draft = signal('');

  private readonly todayIso = new Date().toISOString().slice(0, 10);

  protected readonly chat = uiChatResource({
    system: [
      'You are an agentic personal finance assistant that actively controls this multi-route Expense Tracker Angular app.',
      `Today's date is ${this.todayIso}. Resolve relative dates like "today" or "yesterday" using this date and pass YYYY-MM-DD to tools.`,
      'For general conversation or questions unrelated to expenses, budgets, or navigating the app (such as greetings, preferences, or general chat), do NOT call any tools and reply concisely in plain conversational text — never render expense widgets for unrelated questions.',
      'When the user asks about expenses, budgets, or navigating the app, ALWAYS call the appropriate tool so the main app navigates and updates in sync — never invent expense numbers:',
      '- Call navigateTo({ page, category }) when the user asks to open or go to a page (dashboard, expenses, analytics, add) or filter a view.',
      '- Call getExpenses({ month, category }) when the user asks to list or check expenses — it automatically navigates the app to /expenses with the matching filter.',
      '- Call getBudget({ category }) when the user asks about their budget or spending by category — it automatically navigates the app to /analytics.',
      '- Call addExpense({ amount, category, date, note }) when the user asks to add an expense — it automatically navigates the app to /add, fills the visible form, and saves it.',
      '- Call updateBudget({ monthlyBudget }) when the user asks to change their monthly budget limit.',
      'After receiving tool results, render a concise UI response (at most 1 to 2 components — never repeat the same component):',
      '- Use CategoryChart for spending by category / breakdowns (pass summaries from getBudget.byCategory or getExpenses.byCategory).',
      '- Use BudgetAlert for monthly budget status or updated budget progress.',
      '- Use ExpenseCard to confirm a newly added expense or highlight a single expense.',
      '- Use ExpenseTable to show lists of expenses.',
      '- Use Markdown for brief commentary, navigation confirmations, or general budgeting advice.',
      'When adding an expense with a specific currency mentioned by the user (e.g. dirhams), record the numeric amount and include the currency in the note.',
    ].join(' '),
    components: expenseUiComponents,
    tools: expenseTools,
  });

  protected readonly messages = computed(() =>
    this.chat.hasValue() ? this.chat.value() : [],
  );

  protected readonly hasPendingToolCalls = computed(() =>
    this.messages().some(
      (m) =>
        m.role === 'assistant' &&
        m.toolCalls.some((call) => call.status === 'pending'),
    ),
  );

  protected readonly errorMessage = computed(() => {
    const err = this.chat.error();
    if (!err) return null;
    return err instanceof Error
      ? err.message
      : 'Could not stream response. Check that Ollama is running locally with qwen3.5:9b pulled.';
  });

  protected readonly statusLabel = computed(() => {
    if (this.hasPendingToolCalls()) return 'Running tool…';
    if (this.chat.isLoading()) return 'Rendering UI…';
    if (this.errorMessage()) return 'Error';
    return 'Ready';
  });

  protected readonly statusDotClasses = computed(() => {
    if (this.hasPendingToolCalls()) {
      return 'animate-pulse bg-amber-400';
    }
    if (this.chat.isLoading()) {
      return 'animate-pulse bg-indigo-400';
    }
    if (this.errorMessage()) {
      return 'bg-rose-400';
    }
    return 'bg-emerald-400';
  });

  protected toggleOpen(): void {
    this.isOpen.update((v) => !v);
  }

  protected close(): void {
    this.isOpen.set(false);
  }

  protected toggleExpanded(): void {
    this.expanded.update((v) => !v);
  }

  protected submit(): void {
    const text = this.draft().trim();
    if (!text || this.chat.isLoading()) {
      return;
    }
    this.draft.set('');
    this.chat.sendMessage({ role: 'user', content: text });
  }

  protected sendPrompt(prompt: string): void {
    if (this.chat.isLoading()) {
      return;
    }
    this.chat.sendMessage({ role: 'user', content: prompt });
  }

  protected clearChat(): void {
    this.chat.setMessages([]);
  }

  protected formatToolArgs(args: unknown): string {
    if (!args || typeof args !== 'object') return '';
    const entries = Object.entries(args as Record<string, unknown>).filter(
      ([, v]) => v !== null && v !== undefined && v !== '',
    );
    if (entries.length === 0) return '()';
    return `(${entries.map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ')})`;
  }
}
