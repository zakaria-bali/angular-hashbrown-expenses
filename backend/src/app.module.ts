import { Module } from '@nestjs/common';
import { BudgetModule } from './budget/budget.module';
import { ChatModule } from './chat/chat.module';
import { DatabaseModule } from './database/database.module';
import { ExpensesModule } from './expenses/expenses.module';

@Module({
  imports: [DatabaseModule, ExpensesModule, BudgetModule, ChatModule],
})
export class AppModule {}
