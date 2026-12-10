import { Body, Controller, Get, Inject, Put } from '@nestjs/common';
import { BudgetResponse, BudgetService } from './budget.service';
import { UpdateBudgetDto } from './dto/update-budget.dto';

@Controller('budget')
export class BudgetController {
  constructor(@Inject(BudgetService) private readonly budgetService: BudgetService) {}

  @Get()
  getBudget(): BudgetResponse {
    return this.budgetService.getBudget();
  }

  @Put()
  updateBudget(@Body() dto: UpdateBudgetDto): BudgetResponse {
    return this.budgetService.updateBudget(dto.monthlyBudget);
  }
}
