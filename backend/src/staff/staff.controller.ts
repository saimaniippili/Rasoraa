import { Body, Controller, Get, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import {
  OrdersFilterDto,
  ReservationsFilterDto,
  UpdateMenuAvailabilityDto,
  UpdateOrderStatusDto,
  UpdateReservationStatusDto,
} from './staff.dto.js';
import { StaffService } from './staff.service.js';

@Controller('staff')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STAFF, UserRole.ADMIN)
export class StaffController {
  constructor(private readonly staff: StaffService) {}

  @Get('orders')
  orders(@Query() query: OrdersFilterDto) {
    return this.staff.listOrders(query.status);
  }

  @Patch('orders/:id/status')
  updateOrder(
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.staff.updateOrderStatus(id, dto, request.user!.userId);
  }

  @Get('reservations')
  reservations(@Query() query: ReservationsFilterDto) {
    return this.staff.listReservations(query.date);
  }

  @Patch('reservations/:id/status')
  updateReservation(@Param('id') id: string, @Body() dto: UpdateReservationStatusDto) {
    return this.staff.updateReservationStatus(id, dto);
  }

  @Get('menu-items')
  menuItems() {
    return this.staff.listMenuItems();
  }

  @Patch('menu-items/:id/availability')
  updateMenuAvailability(@Param('id') id: string, @Body() dto: UpdateMenuAvailabilityDto) {
    return this.staff.updateMenuAvailability(id, dto.isAvailable);
  }
}
