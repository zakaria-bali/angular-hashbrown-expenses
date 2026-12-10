import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { Expense, ExpenseCategory } from './expense.types';

@Injectable()
export class ExpensesService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  findAll(category?: ExpenseCategory): Expense[] {
    if (category) {
      return this.database.connection
        .prepare(
          'SELECT id, amount, category, date, note FROM expenses WHERE category = ? ORDER BY date DESC, created_at DESC',
        )
        .all(category) as unknown as Expense[];
    }

    return this.database.connection
      .prepare(
        'SELECT id, amount, category, date, note FROM expenses ORDER BY date DESC, created_at DESC',
      )
      .all() as unknown as Expense[];
  }

  findOne(id: string): Expense {
    const row = this.database.connection
      .prepare('SELECT id, amount, category, date, note FROM expenses WHERE id = ?')
      .get(id) as unknown as Expense | undefined;

    if (!row) {
      throw new NotFoundException(`Expense with id "${id}" not found`);
    }

    return row;
  }

  create(dto: CreateExpenseDto): Expense {
    const id = `exp-${randomUUID().slice(0, 8)}`;
    const amount = Math.round(dto.amount * 100) / 100;
    const note = dto.note?.trim() || `${dto.category} expense`;

    this.database.connection
      .prepare(
        'INSERT INTO expenses (id, amount, category, date, note) VALUES (?, ?, ?, ?, ?)',
      )
      .run(id, amount, dto.category, dto.date, note);

    return {
      id,
      amount,
      category: dto.category,
      date: dto.date,
      note,
    };
  }

  update(id: string, dto: UpdateExpenseDto): Expense {
    const existing = this.findOne(id);
    const updated: Expense = {
      id: existing.id,
      amount:
        dto.amount !== undefined
          ? Math.round(dto.amount * 100) / 100
          : existing.amount,
      category: dto.category ?? existing.category,
      date: dto.date ?? existing.date,
      note: dto.note !== undefined ? dto.note.trim() || existing.note : existing.note,
    };

    this.database.connection
      .prepare(
        'UPDATE expenses SET amount = ?, category = ?, date = ?, note = ? WHERE id = ?',
      )
      .run(updated.amount, updated.category, updated.date, updated.note, id);

    return updated;
  }

  remove(id: string): { deleted: true; id: string } {
    const result = this.database.connection
      .prepare('DELETE FROM expenses WHERE id = ?')
      .run(id);

    if (result.changes === 0) {
      throw new NotFoundException(`Expense with id "${id}" not found`);
    }

    return { deleted: true, id };
  }
}
