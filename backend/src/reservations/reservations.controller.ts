import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { OptionalJwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard.js';
import { CreateReservationDto, ReservationAvailabilityQuery } from './create-reservation.dto.js';
import { ReservationsService } from './reservations.service.js';

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Get('availability')
  availability(@Query() query: ReservationAvailabilityQuery) {
    return this.reservationsService.checkAvailability(query.date, query.timeSlot, query.guests);
  }

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  create(@Body() dto: CreateReservationDto, @Req() request: AuthenticatedRequest) {
    return this.reservationsService.create(dto, request.user?.userId);
  }
}
