import { IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { MenuGroup, OrderStatus, ReservationStatus } from '@prisma/client';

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

export class CreateMenuCategoryDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsEnum(MenuGroup)
  group?: MenuGroup;
}

export class CreateMenuItemDto {
  @IsString()
  @IsNotEmpty()
  categoryId!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  @Min(1)
  priceRupees!: number;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  dietaryTags?: string[];

  @IsOptional()
  @IsString()
  imageUrl?: string | null;
}

export class UpdateMenuItemDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  categoryId?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  priceRupees?: number;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  dietaryTags?: string[];

  @IsOptional()
  @IsString()
  imageUrl?: string | null;
}

export class CreateTableDto {
  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsOptional()
  @IsString()
  displayName?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  capacity?: number;
}

export class UpdateTableDto {
  @IsOptional()
  @IsString()
  displayName?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  capacity?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class MoveDirectionDto {
  @IsEnum(['UP', 'DOWN'])
  direction!: 'UP' | 'DOWN';
}

export class CreateShowcaseCardDto {
  @IsEnum(['HERO', 'GALLERY'])
  placement!: 'HERO' | 'GALLERY';

  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsOptional()
  @IsString()
  shortName?: string;

  @IsOptional()
  @IsString()
  badge?: string;

  @IsString()
  @IsNotEmpty()
  category!: string;

  @IsString()
  @IsNotEmpty()
  subtitle!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  priceRupees?: number;

  @IsString()
  @IsNotEmpty()
  imageUrl!: string;

  @IsOptional()
  @IsBoolean()
  isJain?: boolean;

  @IsOptional()
  @IsBoolean()
  isSignature?: boolean;
}

export class UpdateShowcaseCardDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  title?: string;

  @IsOptional()
  @IsString()
  shortName?: string;

  @IsOptional()
  @IsString()
  badge?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  category?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  subtitle?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  priceRupees?: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  imageUrl?: string;

  @IsOptional()
  @IsBoolean()
  isJain?: boolean;

  @IsOptional()
  @IsBoolean()
  isSignature?: boolean;
}

export class UpdateSettingsDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  restaurantName?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  legalName?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  address?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  phone?: string;

  @IsOptional()
  @IsString()
  gstin?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  gstRateBps?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  cgstRateBps?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  sgstRateBps?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  serviceChargeBps?: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  invoicePrefix?: string;
}

export class RefundOrderDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

export class UpdateDeliverySettingsDto {
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  restaurantLat?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  restaurantLng?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(50)
  maxRadiusKm?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  minOrderPaise?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  packagingChargePaise?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  deliveryFeePaise?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  freeDeliveryThresholdPaise?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  maxActiveOrders?: number;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(180)
  defaultPrepMinutes?: number;

  @IsOptional()
  @IsBoolean()
  onlineOrderingEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  busyMode?: boolean;

  @IsOptional()
  @IsBoolean()
  codEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  codMaxPaise?: number;
}

export class CreateRiderDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  phone!: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  vehicleType?: string;

  @IsOptional()
  @IsString()
  vehicleNumber?: string;
}

export class UpdateRiderDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  phone?: string;

  @IsOptional()
  @IsString()
  vehicleType?: string;

  @IsOptional()
  @IsString()
  vehicleNumber?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}

export class AssignRiderDto {
  @IsString()
  @IsNotEmpty()
  partnerId!: string;
}
