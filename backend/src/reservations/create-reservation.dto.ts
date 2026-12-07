import { IsDateString, IsEmail, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min, Matches } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateReservationDto {
  @IsString() @IsNotEmpty() customerName!: string;
  @IsString() @IsNotEmpty() customerPhone!: string;
  @IsOptional() @IsEmail() customerEmail?: string;
  @IsDateString() date!: string;
  @IsString() @Matches(/^\d{1,2}:\d{2}\s?(AM|PM)$/i) timeSlot!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(10) guests!: number;
  @IsOptional() @IsString() occasion?: string;
  @IsOptional() @IsString() specialRequests?: string;
  @IsOptional() @IsString() tableCode?: string;
}

export class ReservationAvailabilityQuery {
  @IsDateString() date!: string;
  @IsString() @Matches(/^\d{1,2}:\d{2}\s?(AM|PM)$/i) timeSlot!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(10) guests!: number;
}
