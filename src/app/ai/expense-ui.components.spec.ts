import { createUiKit } from '@hashbrownai/angular';
import { expenseUiComponents } from './expense-ui.components';

describe('expenseUiComponents', () => {
  it('registers Markdown, CategoryChart, BudgetAlert, ExpenseCard, and ExpenseTable', () => {
    const names = expenseUiComponents.map((entry) => entry.name);

    expect(names).toEqual([
      'Markdown',
      'CategoryChart',
      'BudgetAlert',
      'ExpenseCard',
      'ExpenseTable',
    ]);
  });

  it('builds a valid Hashbrown UI kit schema for Ollama structured UI output', () => {
    const kit = createUiKit({ components: expenseUiComponents });
    expect(kit).toBeTruthy();
    expect(kit.components.length).toBe(5);
  });
});
