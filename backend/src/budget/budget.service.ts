import { Inject, Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

export interface BudgetResponse {
  monthlyBudget: number;
}

@Injectable()
export class BudgetService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  getBudget(): BudgetResponse {
    const row = this.database.connection
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get('monthly_budget') as { value: string } | undefined;

    const monthlyBudget = row ? Number(row.value) : 1400;
    return { monthlyBudget };
  }

  updateBudget(limit: number): BudgetResponse {
    const rounded = Math.round(limit * 100) / 100;
    this.database.connection
      .prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      )
      .run('monthly_budget', String(rounded));

    return { monthlyBudget: rounded };
  }
}
