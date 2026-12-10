import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Expense } from '../expenses/expense.types';

const INITIAL_EXPENSES: Expense[] = [
  {
    id: 'exp-1',
    amount: 640,
    category: 'Housing',
    date: '2026-12-01',
    note: 'Monthly apartment rent share',
  },
  {
    id: 'exp-2',
    amount: 86.5,
    category: 'Food',
    date: '2026-12-03',
    note: 'Weekly groceries at farmers market',
  },
  {
    id: 'exp-3',
    amount: 112.4,
    category: 'Utilities',
    date: '2026-12-04',
    note: 'Electricity and fiber internet bill',
  },
  {
    id: 'exp-4',
    amount: 42,
    category: 'Transport',
    date: '2026-12-05',
    note: 'Monthly metro pass reload',
  },
  {
    id: 'exp-5',
    amount: 54.75,
    category: 'Entertainment',
    date: '2026-12-06',
    note: 'Cinema tickets and dinner with friends',
  },
  {
    id: 'exp-6',
    amount: 38.2,
    category: 'Food',
    date: '2026-12-07',
    note: 'Coffee beans and bakery pastries',
  },
  {
    id: 'exp-7',
    amount: 129.99,
    category: 'Shopping',
    date: '2026-12-08',
    note: 'Winter running jacket',
  },
  {
    id: 'exp-8',
    amount: 45,
    category: 'Health',
    date: '2026-12-09',
    note: 'Gym membership renewal',
  },
];

const NOVEMBER_EXPENSES: Expense[] = [
  {
    id: 'exp-nov-1',
    amount: 42,
    category: 'Transport',
    date: '2026-11-04',
    note: 'Monthly metro pass',
  },
  {
    id: 'exp-nov-2',
    amount: 35.5,
    category: 'Transport',
    date: '2026-11-18',
    note: 'Airport taxi ride',
  },
  {
    id: 'exp-nov-3',
    amount: 68.4,
    category: 'Food',
    date: '2026-11-22',
    note: 'Supermarket weekly groceries',
  },
];

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private db!: DatabaseSync;

  onModuleInit(): void {
    const dbPath =
      process.env.DATABASE_PATH ?? join(process.cwd(), 'data', 'expenses.db');

    if (dbPath !== ':memory:') {
      mkdirSync(dirname(dbPath), { recursive: true });
    }

    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS expenses (
        id TEXT PRIMARY KEY,
        amount REAL NOT NULL,
        category TEXT NOT NULL,
        date TEXT NOT NULL,
        note TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);

    this.seedDefaults();
  }

  onModuleDestroy(): void {
    this.db?.close();
  }

  get connection(): DatabaseSync {
    return this.db;
  }

  private seedDefaults(): void {
    const budgetRow = this.db
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get('monthly_budget') as { value: string } | undefined;

    if (!budgetRow) {
      this.db
        .prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
        .run('monthly_budget', '1400');
    }

    const seededRow = this.db
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get('expenses_seeded') as { value: string } | undefined;

    if (!seededRow && process.env.DISABLE_SEED !== 'true') {
      const insertExpense = this.db.prepare(
        'INSERT OR IGNORE INTO expenses (id, amount, category, date, note) VALUES (?, ?, ?, ?, ?)',
      );
      for (const item of INITIAL_EXPENSES) {
        insertExpense.run(
          item.id,
          item.amount,
          item.category,
          item.date,
          item.note,
        );
      }
      this.db
        .prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
        .run('expenses_seeded', 'true');
    }

    const novSeededRow = this.db
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get('november_expenses_seeded') as { value: string } | undefined;

    if (!novSeededRow && process.env.DISABLE_SEED !== 'true') {
      const insertExpense = this.db.prepare(
        'INSERT OR IGNORE INTO expenses (id, amount, category, date, note) VALUES (?, ?, ?, ?, ?)',
      );
      for (const item of NOVEMBER_EXPENSES) {
        insertExpense.run(
          item.id,
          item.amount,
          item.category,
          item.date,
          item.note,
        );
      }
      this.db
        .prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
        .run('november_expenses_seeded', 'true');
    }
  }
}
