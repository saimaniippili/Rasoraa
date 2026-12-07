import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { OrderChannel, OrderPaymentMethod, OrderStatus, PaymentStatus, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateOrderDto } from './create-order.dto.js';

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateOrderDto, idempotencyKey?: string, userId?: string) {
    if (idempotencyKey) {
      const existing = await this.prisma.order.findUnique({
        where: { idempotencyKey },
        include: { items: true, delivery: true },
      });
      if (existing) return existing;
    }

    const quantities = new Map<string, number>();
    for (const line of dto.items) {
      quantities.set(line.menuItemId, (quantities.get(line.menuItemId) ?? 0) + line.quantity);
    }
    const menuItems = await this.prisma.menuItem.findMany({
      where: { id: { in: [...quantities.keys()] }, isActive: true, isAvailable: true },
      select: { id: true, name: true, currentPricePaise: true },
    });
    if (menuItems.length !== quantities.size) {
      throw new BadRequestException('One or more dishes are unavailable. Refresh the menu and try again.');
    }

    const paymentMethod = dto.paymentMethod ?? (dto.channel === OrderChannel.ONLINE_DELIVERY ? OrderPaymentMethod.ON_DELIVERY : OrderPaymentMethod.AT_RESTAURANT);
    if (dto.channel === OrderChannel.ONLINE_DELIVERY && paymentMethod !== OrderPaymentMethod.ON_DELIVERY) {
      throw new BadRequestException('Delivery checkout currently supports payment on delivery.');
    }

    let tableId: string | undefined;
    if (dto.channel === OrderChannel.DINE_IN_QR) {
      const table = await this.prisma.restaurantTable.findUnique({ where: { code: dto.tableCode } });
      if (!table?.isActive) throw new NotFoundException('The table QR code is invalid or inactive.');
      tableId = table.id;
    }

    const deliveryAddress: Prisma.InputJsonValue | undefined =
      dto.channel === OrderChannel.ONLINE_DELIVERY && dto.deliveryAddress
        ? {
            recipient: dto.deliveryAddress.recipient,
            phone: dto.deliveryAddress.phone,
            line1: dto.deliveryAddress.line1,
            ...(dto.deliveryAddress.line2 ? { line2: dto.deliveryAddress.line2 } : {}),
            ...(dto.deliveryAddress.landmark ? { landmark: dto.deliveryAddress.landmark } : {}),
            city: dto.deliveryAddress.city,
            state: dto.deliveryAddress.state,
            postalCode: dto.deliveryAddress.postalCode,
          }
        : undefined;
    const orderLines = menuItems.map((item) => {
      const quantity = quantities.get(item.id)!;
      return {
        menuItemId: item.id,
        itemName: item.name,
        quantity,
        unitPricePaise: item.currentPricePaise,
        lineTotalPaise: item.currentPricePaise * quantity,
      };
    });
    const subtotalPaise = orderLines.reduce((sum, line) => sum + line.lineTotalPaise, 0);
    const orderNumber =
      'RSR-' + Date.now().toString(36).toUpperCase() + '-' + randomBytes(3).toString('hex').toUpperCase();

    return this.prisma.$transaction(async (transaction) => {
      const order = await transaction.order.create({
        data: {
          orderNumber,
          channel: dto.channel,
          paymentMethod,
          status: OrderStatus.CREATED,
          customerName: dto.customerName.trim(),
          customerPhone: dto.customerPhone.trim(),
          customerEmail: dto.customerEmail?.trim(),
          userId,
          tableId,
          deliveryAddress,
          subtotalPaise,
          totalPaise: subtotalPaise,
          notes: dto.notes?.trim(),
          idempotencyKey,
          items: { create: orderLines },
        },
      });
      await transaction.orderStatusHistory.create({
        data: { orderId: order.id, status: OrderStatus.CREATED, note: 'Order received' },
      });
      if (dto.channel === OrderChannel.ONLINE_DELIVERY) {
        await transaction.delivery.create({ data: { orderId: order.id } });
      }
      return transaction.order.findUniqueOrThrow({
        where: { id: order.id },
        include: { items: true, delivery: true },
      });
    });
  }

  async payOrder(orderId: string, userId: string, role: UserRole, method = 'UPI') {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, table: true },
    });
    if (!order) throw new NotFoundException('Order not found.');
    const isStaff = role === UserRole.STAFF || role === UserRole.ADMIN;
    if (order.userId && order.userId !== userId && !isStaff) {
      throw new ForbiddenException('You are not authorized to pay for this order.');
    }
    if (order.paymentStatus === PaymentStatus.PAID) {
      return order;
    }

    const normalizedMethod = ['UPI', 'CARD', 'WALLET'].includes(method.toUpperCase())
      ? method.toUpperCase()
      : 'UPI';
    const providerPaymentId = `PAY-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;

    return this.prisma.$transaction(async (transaction) => {
      const payment = await transaction.payment.create({
        data: {
          orderId: order.id,
          provider: normalizedMethod,
          providerPaymentId,
          status: PaymentStatus.PAID,
          amountPaise: order.totalPaise,
          currency: 'INR',
        },
      });
      await transaction.paymentEvent.create({
        data: {
          paymentId: payment.id,
          eventType: 'payment.captured',
          payload: { method: normalizedMethod, paidAt: new Date().toISOString() },
        },
      });
      return transaction.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: PaymentStatus.PAID,
          paymentMethod: OrderPaymentMethod.ONLINE_GATEWAY,
        },
        include: { items: true, table: true, payments: true },
      });
    });
  }
}
