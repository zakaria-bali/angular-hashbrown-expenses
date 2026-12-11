import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from './app.module';
import { BudgetController } from './budget/budget.controller';
import { ChatController } from './chat/chat.controller';
import { ExpensesController } from './expenses/expenses.controller';

describe('Expense Tracker Backend (SQLite)', () => {
  let moduleRef: TestingModule;
  let expensesController: ExpensesController;
  let budgetController: BudgetController;
  let chatController: ChatController;

  beforeEach(async () => {
    process.env.DATABASE_PATH = ':memory:';
    delete process.env.DISABLE_SEED;

    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    await moduleRef.init();
    expensesController = moduleRef.get(ExpensesController);
    budgetController = moduleRef.get(BudgetController);
    chatController = moduleRef.get(ChatController);
  });

  afterEach(async () => {
    await moduleRef.close();
  });

  it('seeds initial expenses and default budget in SQLite', () => {
    const expenses = expensesController.findAll();
    expect(expenses.length).toBe(11);
    expect(budgetController.getBudget()).toEqual({ monthlyBudget: 1400 });
  });

  it('creates, updates, filters, and deletes an expense', () => {
    const created = expensesController.create({
      amount: 19.95,
      category: 'Food',
      date: '2026-12-10',
      note: 'Ramen lunch',
    });

    expect(created.id).toBeTruthy();
    expect(expensesController.findOne(created.id)).toEqual(created);

    const updated = expensesController.update(created.id, {
      amount: 22.5,
      note: 'Ramen and gyoza',
    });
    expect(updated.amount).toBe(22.5);
    expect(updated.note).toBe('Ramen and gyoza');

    const foodExpenses = expensesController.findAll('Food');
    expect(foodExpenses.some((e) => e.id === created.id)).toBe(true);

    const removed = expensesController.remove(created.id);
    expect(removed).toEqual({ deleted: true, id: created.id });
    expect(() => expensesController.findOne(created.id)).toThrow(NotFoundException);
  });

  it('persists updated monthly budget in SQLite', () => {
    expect(budgetController.updateBudget({ monthlyBudget: 2000 })).toEqual({
      monthlyBudget: 2000,
    });
    expect(budgetController.getBudget()).toEqual({ monthlyBudget: 2000 });
  });

  it('reports Ollama chat configuration status', () => {
    const status = chatController.health();
    expect(status.provider).toBe('ollama');
    expect(status.configured).toBe(true);
    expect(status.model).toBeTruthy();
    expect(status.host).toBeTruthy();
  });
});
