import { Body, Controller, Get, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { RiderService } from './rider.service.js';

@Controller('v1/rider')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.RIDER, UserRole.ADMIN)
export class RiderController {
  constructor(private readonly rider: RiderService) {}

  @Get('me')
  me(@Req() request: AuthenticatedRequest) {
    return this.rider.getProfileAndAssignments(request.user!.userId);
  }

  @Patch('availability')
  setAvailability(@Req() request: AuthenticatedRequest, @Body() body: { isAvailable: boolean }) {
    return this.rider.toggleAvailability(request.user!.userId, Boolean(body?.isAvailable));
  }

  @Patch('assignments/:id/pickup')
  pickup(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.rider.confirmPickup(request.user!.userId, id);
  }

  @Patch('assignments/:id/deliver')
  deliver(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { codCollectedPaise?: number },
  ) {
    return this.rider.confirmDelivery(request.user!.userId, id, body?.codCollectedPaise);
  }

  @Patch('assignments/:id/fail')
  fail(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { reason?: string },
  ) {
    return this.rider.markFailed(request.user!.userId, id, body?.reason);
  }
}
