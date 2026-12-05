import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsDefined, IsEmail, IsEnum, IsInt, IsNotEmpty,
  IsOptional, IsString, Max, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { OrderChannel, OrderPaymentMethod } from '@prisma/client';

export class CreateOrderLineDto {
  @IsString()
  @IsNotEmpty()
  menuItemId!: string;

  @IsInt()
  @Min(1)
  @Max(20)
  quantity!: number;
}

export class DeliveryAddressDto {
  @IsString() @IsNotEmpty() recipient!: string;
  @IsString() @IsNotEmpty() phone!: string;
  @IsString() @IsNotEmpty() line1!: string;
  @IsOptional() @IsString() line2?: string;
  @IsOptional() @IsString() landmark?: string;
  @IsString() @IsNotEmpty() city!: string;
  @IsString() @IsNotEmpty() state!: string;
  @IsString() @IsNotEmpty() postalCode!: string;
}

export class CreateOrderDto {
  @IsEnum(OrderChannel)
  channel!: OrderChannel;

  @IsOptional()
  @IsEnum(OrderPaymentMethod)
  paymentMethod?: OrderPaymentMethod;

  @IsString()
  @IsNotEmpty()
  customerName!: string;

  @IsString()
  @IsNotEmpty()
  customerPhone!: string;

  @IsOptional()
  @IsEmail()
  customerEmail?: string;

  @ValidateIf((order: CreateOrderDto) => order.channel === OrderChannel.DINE_IN_QR)
  @IsString()
  @IsNotEmpty()
  tableCode?: string;

  @ValidateIf((order: CreateOrderDto) => order.channel === OrderChannel.ONLINE_DELIVERY)
  @IsDefined()
  @ValidateNested()
  @Type(() => DeliveryAddressDto)
  deliveryAddress?: DeliveryAddressDto;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderLineDto)
  items!: CreateOrderLineDto[];

  @IsOptional()
  @IsString()
  notes?: string;
}
