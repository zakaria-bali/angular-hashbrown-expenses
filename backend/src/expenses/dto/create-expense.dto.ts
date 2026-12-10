import { Type } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
} from 'class-validator';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../expense.types';

export class CreateExpenseDto {
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  amount!: number;

  @IsIn(EXPENSE_CATEGORIES)
  category!: ExpenseCategory;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be in YYYY-MM-DD format',
  })
  date!: string;

  @IsOptional()
  @IsString()
  note?: string;
}
