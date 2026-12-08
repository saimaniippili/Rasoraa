import { Body, Controller, Get, Headers, Param, Post, Req, UseGuards } from '@nestjs/common';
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

  @Get(':id/status')
  getStatus(@Param('id') id: string) {
    return this.ordersService.getOrderStatus(id);
  }

  @Post(':id/phonepe/initiate')
  @UseGuards(OptionalJwtAuthGuard)
  initiatePhonePe(
    @Param('id') id: string,
    @Body() body: { redirectUrl?: string },
  ) {
    return this.ordersService.initiatePhonePePayment(id, body?.redirectUrl);
  }

  @Post(':id/phonepe/verify')
  @UseGuards(OptionalJwtAuthGuard)
  verifyPhonePe(
    @Param('id') id: string,
    @Body() body: { merchantTransactionId: string },
  ) {
    return this.ordersService.verifyPhonePePayment(id, body.merchantTransactionId);
  }

  @Post('phonepe/callback')
  phonePeCallback(@Body() body: { response?: string }) {
    return this.ordersService.handlePhonePeCallback(body?.response);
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
