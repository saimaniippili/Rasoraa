import { Body, Controller, Headers, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, OptionalJwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard.js';
import { CreateOrderDto } from './create-order.dto.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  create(
    @Body() dto: CreateOrderDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.ordersService.create(dto, idempotencyKey, request.user?.userId);
  }

  @Post(':id/pay')
  @UseGuards(JwtAuthGuard)
  payOrder(
    @Param('id') id: string,
    @Body() body: { method?: string },
    @Req() request: AuthenticatedRequest,
  ) {
    return this.ordersService.payOrder(id, request.user!.userId, request.user!.role, body?.method);
  }
}
