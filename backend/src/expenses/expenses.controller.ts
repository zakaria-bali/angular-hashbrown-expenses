import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { EXPENSE_CATEGORIES, Expense, ExpenseCategory } from './expense.types';
import { ExpensesService } from './expenses.service';

@Controller('expenses')
export class ExpensesController {
  constructor(
    @Inject(ExpensesService) private readonly expensesService: ExpensesService,
  ) {}

  @Get()
  findAll(@Query('category') category?: string): Expense[] {
    if (category && category !== 'All') {
      if (!EXPENSE_CATEGORIES.includes(category as ExpenseCategory)) {
        throw new BadRequestException(`Invalid category "${category}"`);
      }
      return this.expensesService.findAll(category as ExpenseCategory);
    }
    return this.expensesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string): Expense {
    return this.expensesService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateExpenseDto): Expense {
    return this.expensesService.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateExpenseDto): Expense {
    return this.expensesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string): { deleted: true; id: string } {
    return this.expensesService.remove(id);
  }
}
