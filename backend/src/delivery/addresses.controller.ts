import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard.js';
import { CreateAddressDto, UpdateAddressDto } from './delivery.dto.js';
import { DeliveryService } from './delivery.service.js';

@Controller('v1/customers/addresses')
@UseGuards(JwtAuthGuard)
export class AddressesController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get()
  list(@Req() request: AuthenticatedRequest) {
    return this.delivery.listAddresses(request.user!.userId);
  }

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() dto: CreateAddressDto) {
    return this.delivery.createAddress(request.user!.userId, dto);
  }

  @Patch(':id')
  update(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.delivery.updateAddress(request.user!.userId, id, dto);
  }

  @Patch(':id/default')
  setDefault(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.delivery.setDefaultAddress(request.user!.userId, id);
  }

  @Delete(':id')
  remove(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.delivery.deleteAddress(request.user!.userId, id);
  }
}
