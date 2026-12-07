import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DeliveryStatus, OrderStatus, ReservationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { UpdateOrderStatusDto, UpdateReservationStatusDto } from './staff.dto.js';

const allowedOrderTransitions: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.CREATED]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [OrderStatus.READY, OrderStatus.CANCELLED],
  [OrderStatus.READY]: [OrderStatus.OUT_FOR_DELIVERY, OrderStatus.COMPLETED, OrderStatus.CANCELLED],
  [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.COMPLETED, OrderStatus.CANCELLED],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELLED]: [],
};

@Injectable()
export class StaffService {
  constructor(private readonly prisma: PrismaService) {}

  listOrders(status?: OrderStatus) {
    return this.prisma.order.findMany({
      where: status ? { status } : undefined,
      include: { items: true, table: true, delivery: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async updateOrderStatus(orderId: string, dto: UpdateOrderStatusDto, staffId: string) {
    const current = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!current) throw new NotFoundException('Order not found.');
    if (!allowedOrderTransitions[current.status].includes(dto.status)) {
      throw new BadRequestException('That order status transition is not allowed.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const order = await transaction.order.update({
        where: { id: orderId },
        data: { status: dto.status },
        include: { items: true, table: true, delivery: true },
      });
      await transaction.orderStatusHistory.create({
        data: { orderId, status: dto.status, note: dto.note?.trim(), changedById: staffId },
      });
      if (current.channel === 'ONLINE_DELIVERY') {
        const deliveryStatus =
          dto.status === OrderStatus.OUT_FOR_DELIVERY
            ? DeliveryStatus.IN_TRANSIT
            : dto.status === OrderStatus.COMPLETED
              ? DeliveryStatus.DELIVERED
              : dto.status === OrderStatus.CANCELLED
                ? DeliveryStatus.FAILED
                : undefined;
        if (deliveryStatus) {
          await transaction.delivery.updateMany({ where: { orderId }, data: { status: deliveryStatus } });
        }
      }
      return order;
    });
  }

  listReservations(date?: string) {
    const todayInIndia = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
    const from = new Date(`${date ?? todayInIndia}T00:00:00.000Z`);
    const to = date ? new Date(`${date}T23:59:59.999Z`) : new Date(from.getTime() + 30 * 86400000);
    return this.prisma.reservation.findMany({
      where: { date: { gte: from, lte: to } },
      include: { table: { select: { code: true, displayName: true } } },
      orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
      take: 200,
    });
  }

  async updateReservationStatus(reservationId: string, dto: UpdateReservationStatusDto) {
    const exists = await this.prisma.reservation.findUnique({ where: { id: reservationId }, select: { id: true } });
    if (!exists) throw new NotFoundException('Reservation not found.');
    return this.prisma.reservation.update({
      where: { id: reservationId },
      data: { status: dto.status },
      include: { table: { select: { code: true, displayName: true } } },
    });
  }

  async listMenuItems() {
    return this.prisma.menuItem.findMany({
      include: { category: { select: { name: true } } },
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
    });
  }

  async updateMenuAvailability(itemId: string, isAvailable: boolean) {
    const result = await this.prisma.menuItem.updateMany({
      where: { id: itemId },
      data: { isAvailable },
    });
    if (result.count === 0) throw new NotFoundException('Menu item not found.');
    return this.prisma.menuItem.findUnique({ where: { id: itemId } });
  }
}
