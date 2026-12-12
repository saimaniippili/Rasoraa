import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { OptionalJwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard.js';
import { CheckZoneDto } from './delivery.dto.js';
import { DeliveryService } from './delivery.service.js';

@Controller('v1/delivery')
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get('settings')
  async publicSettings() {
    const settings = await this.delivery.getDeliverySettings();
    return {
      maxRadiusKm: settings.maxRadiusKm,
      minOrderPaise: settings.minOrderPaise,
      packagingChargePaise: settings.packagingChargePaise,
      deliveryFeePaise: settings.deliveryFeePaise,
      freeDeliveryThresholdPaise: settings.freeDeliveryThresholdPaise,
      defaultPrepMinutes: settings.defaultPrepMinutes,
      onlineOrderingEnabled: settings.onlineOrderingEnabled,
      busyMode: settings.busyMode,
      codEnabled: settings.codEnabled,
      codMaxPaise: settings.codMaxPaise,
    };
  }

  @Post('check-zone')
  @UseGuards(OptionalJwtAuthGuard)
  checkZone(@Body() dto: CheckZoneDto, @Req() request: AuthenticatedRequest) {
    return this.delivery.checkZone(dto, request.user?.userId);
  }
}
