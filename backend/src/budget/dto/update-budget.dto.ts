import { Type } from 'class-transformer';
import { IsNumber, IsPositive } from 'class-validator';

export class UpdateBudgetDto {
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  monthlyBudget!: number;
}
