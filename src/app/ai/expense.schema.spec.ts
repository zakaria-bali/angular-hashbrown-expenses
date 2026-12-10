import { s } from '@hashbrownai/core';
import { parsedExpenseSchema } from './expense.schema';

describe('parsedExpenseSchema', () => {
  it('emits a valid JSON schema with all four typed expense fields', () => {
    const jsonSchema = s.toJsonSchema(parsedExpenseSchema);

    expect(jsonSchema.type).toBe('object');
    expect(Object.keys(jsonSchema.properties)).toEqual([
      'amount',
      'category',
      'date',
      'note',
    ]);
    expect(jsonSchema.properties.amount.type).toBe('number');
    expect(jsonSchema.properties.category.enum).toContain('Transport');
    expect(jsonSchema.properties.date.type).toBe('string');
    expect(jsonSchema.properties.note.type).toBe('string');
  });

  it('validates a well-formed parsed expense object and rejects invalid categories', () => {
    expect(() =>
      parsedExpenseSchema.validate({
        amount: 80,
        category: 'Transport',
        date: '2026-12-04',
        note: 'Taxi ride',
      }),
    ).not.toThrow();

    expect(() =>
      parsedExpenseSchema.validate({
        amount: 80,
        category: 'NotACategory',
        date: '2026-12-04',
        note: 'Taxi ride',
      }),
    ).toThrow();
  });
});
