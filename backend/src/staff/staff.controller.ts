import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Sse, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { OrderEventsService } from '../notifications/order-events.service.js';
import {
  AssignRiderDto,
  CreateMenuCategoryDto,
  CreateMenuItemDto,
  CreateRiderDto,
  CreateShowcaseCardDto,
  CreateTableDto,
  MoveDirectionDto,
  OrdersFilterDto,
  RefundOrderDto,
  ReservationsFilterDto,
  UpdateDeliverySettingsDto,
  UpdateMenuAvailabilityDto,
  UpdateMenuItemDto,
  UpdateOrderStatusDto,
  UpdateReservationStatusDto,
  UpdateRiderDto,
  UpdateSettingsDto,
  UpdateShowcaseCardDto,
  UpdateTableDto,
} from './staff.dto.js';
import { StaffService } from './staff.service.js';

@Controller('staff')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STAFF, UserRole.ADMIN)
export class StaffController {
  constructor(
    private readonly staff: StaffService,
    private readonly orderEvents: OrderEventsService,
  ) {}

  @Sse('orders/stream')
  streamOrders() {
    return this.orderEvents.streamForStaff();
  }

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

  @Patch('orders/:id/mark-paid')
  markOrderPaid(@Param('id') id: string) {
    return this.staff.markOrderPaid(id);
  }

  @Get('reservations')
  reservations(@Query() query: ReservationsFilterDto) {
    return this.staff.listReservations(query.date);
  }

  @Patch('reservations/:id/status')
  updateReservation(@Param('id') id: string, @Body() dto: UpdateReservationStatusDto) {
    return this.staff.updateReservationStatus(id, dto);
  }

  @Get('menu-categories')
  menuCategories() {
    return this.staff.listMenuCategories();
  }

  @Post('menu-categories')
  createMenuCategory(@Body() dto: CreateMenuCategoryDto) {
    return this.staff.createMenuCategory(dto);
  }

  @Patch('menu-categories/:id/move')
  moveMenuCategory(@Param('id') id: string, @Body() dto: MoveDirectionDto) {
    return this.staff.moveMenuCategory(id, dto.direction);
  }

  @Delete('menu-categories/:id')
  deleteMenuCategory(@Param('id') id: string) {
    return this.staff.deleteMenuCategory(id);
  }

  @Get('menu-items')
  menuItems() {
    return this.staff.listMenuItems();
  }

  @Post('menu-items')
  createMenuItem(@Body() dto: CreateMenuItemDto) {
    return this.staff.createMenuItem(dto);
  }

  @Patch('menu-items/:id/move')
  moveMenuItem(@Param('id') id: string, @Body() dto: MoveDirectionDto) {
    return this.staff.moveMenuItem(id, dto.direction);
  }

  @Patch('menu-items/:id')
  updateMenuItem(@Param('id') id: string, @Body() dto: UpdateMenuItemDto) {
    return this.staff.updateMenuItem(id, dto);
  }

  @Delete('menu-items/:id')
  deleteMenuItem(@Param('id') id: string) {
    return this.staff.deleteMenuItem(id);
  }

  @Patch('menu-items/:id/availability')
  updateMenuAvailability(@Param('id') id: string, @Body() dto: UpdateMenuAvailabilityDto) {
    return this.staff.updateMenuAvailability(id, dto.isAvailable);
  }

  @Get('tables')
  tables() {
    return this.staff.listTables();
  }

  @Post('tables')
  createTable(@Body() dto: CreateTableDto) {
    return this.staff.createTable(dto);
  }

  @Patch('tables/:id')
  updateTable(@Param('id') id: string, @Body() dto: UpdateTableDto) {
    return this.staff.updateTable(id, dto);
  }

  @Delete('tables/:id')
  deleteTable(@Param('id') id: string) {
    return this.staff.deleteTable(id);
  }

  @Get('showcase')
  showcase() {
    return this.staff.listShowcaseCards();
  }

  @Post('showcase')
  createShowcase(@Body() dto: CreateShowcaseCardDto) {
    return this.staff.createShowcaseCard(dto);
  }

  @Patch('showcase/:id')
  updateShowcase(@Param('id') id: string, @Body() dto: UpdateShowcaseCardDto) {
    return this.staff.updateShowcaseCard(id, dto);
  }

  @Patch('showcase/:id/move')
  moveShowcase(@Param('id') id: string, @Body() dto: MoveDirectionDto) {
    return this.staff.moveShowcaseCard(id, dto.direction);
  }

  @Delete('showcase/:id')
  deleteShowcase(@Param('id') id: string) {
    return this.staff.deleteShowcaseCard(id);
  }

  @Get('settings')
  settings() {
    return this.staff.getSettings();
  }

  @Patch('settings')
  updateSettings(@Body() dto: UpdateSettingsDto) {
    return this.staff.updateSettings(dto);
  }

  @Get('invoices')
  invoices() {
    return this.staff.listInvoices();
  }

  @Post('orders/:id/invoice')
  issueInvoice(@Param('id') id: string) {
    return this.staff.issueOrderInvoice(id);
  }

  @Post('orders/:id/refund')
  refundOrder(@Param('id') id: string, @Body() dto: RefundOrderDto) {
    return this.staff.refundOrder(id, dto?.reason);
  }

  @Get('delivery-settings')
  deliverySettings() {
    return this.staff.getDeliverySettings();
  }

  @Patch('delivery-settings')
  updateDeliverySettings(@Body() dto: UpdateDeliverySettingsDto) {
    return this.staff.updateDeliverySettings(dto);
  }

  @Get('riders')
  riders() {
    return this.staff.listRiders();
  }

  @Post('riders')
  createRider(@Body() dto: CreateRiderDto) {
    return this.staff.createRider(dto);
  }

  @Patch('riders/:id')
  updateRider(@Param('id') id: string, @Body() dto: UpdateRiderDto) {
    return this.staff.updateRider(id, dto);
  }

  @Post('orders/:id/assign-rider')
  assignRider(
    @Param('id') id: string,
    @Body() dto: AssignRiderDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.staff.assignRider(id, dto, request.user!.userId);
  }

  @Get('delivery-analytics')
  deliveryAnalytics() {
    return this.staff.getDeliveryAnalytics();
  }
}
