import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OptionalJwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [AuthModule],
  controllers: [OrdersController],
  providers: [OrdersService, OptionalJwtAuthGuard],
})
export class OrdersModule {}
