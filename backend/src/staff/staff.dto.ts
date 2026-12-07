import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { OrderStatus, ReservationStatus } from '@prisma/client';

export class OrdersFilterDto {
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}

export class ReservationsFilterDto {
  @IsOptional()
  @IsString()
  date?: string;
}

export class UpdateOrderStatusDto {
  @IsEnum(OrderStatus)
  status!: OrderStatus;

  @IsOptional()
  @IsString()
  note?: string;
}

export class UpdateReservationStatusDto {
  @IsEnum(ReservationStatus)
  status!: ReservationStatus;
}

export class UpdateMenuAvailabilityDto {
  @IsBoolean()
  isAvailable!: boolean;
}
