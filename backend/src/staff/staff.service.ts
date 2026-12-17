import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DeliveryStatus, MenuGroup, OrderStatus, PaymentStatus, ReservationStatus } from '@prisma/client';
import { EmailService } from '../notifications/email.service.js';
import { OrderEventsService } from '../notifications/order-events.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { DEFAULT_TAX_RULES, formatInvoiceNumber } from '../orders/billing.utils.js';
import {
  AssignRiderDto,
  CreateMenuCategoryDto,
  CreateMenuItemDto,
  CreateRiderDto,
  CreateShowcaseCardDto,
  CreateTableDto,
  UpdateDeliverySettingsDto,
  UpdateMenuItemDto,
  UpdateOrderStatusDto,
  UpdateReservationStatusDto,
  UpdateRiderDto,
  UpdateSettingsDto,
  UpdateShowcaseCardDto,
  UpdateTableDto,
} from './staff.dto.js';

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'item';
}

const allowedOrderTransitions: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.CREATED]: [
    OrderStatus.CONFIRMED,
    OrderStatus.PREPARING,
    OrderStatus.READY,
    OrderStatus.PACKED,
    OrderStatus.COMPLETED,
    OrderStatus.REJECTED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.CONFIRMED]: [
    OrderStatus.PREPARING,
    OrderStatus.READY,
    OrderStatus.PACKED,
    OrderStatus.COMPLETED,
    OrderStatus.REJECTED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.PREPARING]: [
    OrderStatus.READY,
    OrderStatus.PACKED,
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.COMPLETED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.READY]: [
    OrderStatus.PACKED,
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.COMPLETED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.PACKED]: [
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.COMPLETED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.OUT_FOR_DELIVERY]: [
    OrderStatus.COMPLETED,
    OrderStatus.DELIVERY_FAILED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.REJECTED]: [],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.DELIVERY_FAILED]: [OrderStatus.OUT_FOR_DELIVERY, OrderStatus.CANCELLED],
};

@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly orderEvents: OrderEventsService,
  ) {}

  listOrders(status?: OrderStatus) {
    return this.prisma.order.findMany({
      where: status ? { status } : undefined,
      include: {
        items: true,
        table: true,
        delivery: true,
        deliveryAssignment: { include: { partner: true } },
        invoice: true,
        payments: { orderBy: { createdAt: 'desc' }, take: 3 },
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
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

    const updatedOrder = await this.prisma.$transaction(async (transaction) => {
      const order = await transaction.order.update({
        where: { id: orderId },
        data: { status: dto.status },
        include: {
          items: true,
          table: true,
          delivery: true,
          invoice: true,
          user: { select: { email: true } },
        },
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

    if (dto.status === OrderStatus.COMPLETED) {
      const toEmail = updatedOrder.customerEmail || updatedOrder.user?.email;
      if (toEmail) {
        this.emailService
          .sendThankYouAndReceipt({
            toEmail,
            customerName: updatedOrder.customerName,
            orderNumber: updatedOrder.orderNumber,
            invoiceNumber: updatedOrder.invoice?.invoiceNumber,
            tableCode: updatedOrder.table?.code,
            subtotalPaise: updatedOrder.subtotalPaise,
            cgstPaise: updatedOrder.cgstPaise,
            sgstPaise: updatedOrder.sgstPaise,
            totalPaise: updatedOrder.totalPaise,
            paymentMethod: updatedOrder.paymentMethod,
            items: updatedOrder.items,
          })
          .catch(() => undefined);
      }
    }

    this.orderEvents.emit({
      type: 'order.updated',
      orderId: updatedOrder.id,
      orderNumber: updatedOrder.orderNumber,
      channel: updatedOrder.channel,
      status: updatedOrder.status,
      order: updatedOrder,
    });

    return updatedOrder;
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
      where: { isActive: true },
      include: { category: { select: { id: true, name: true } } },
      orderBy: [{ category: { sortOrder: 'asc' } }, { sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async moveMenuCategory(categoryId: string, direction: 'UP' | 'DOWN') {
    const categories = await this.prisma.menuCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    const idx = categories.findIndex((c) => c.id === categoryId);
    if (idx === -1) throw new NotFoundException('Category not found.');
    const swapIdx = direction === 'UP' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= categories.length) return { moved: false };

    const reordered = [...categories];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);

    await this.prisma.$transaction(
      reordered.map((cat, order) =>
        this.prisma.menuCategory.update({ where: { id: cat.id }, data: { sortOrder: order } })
      )
    );
    return { moved: true };
  }

  async deleteMenuCategory(categoryId: string) {
    const existing = await this.prisma.menuCategory.findUnique({ where: { id: categoryId } });
    if (!existing) throw new NotFoundException('Category not found.');
    await this.prisma.$transaction([
      this.prisma.menuItem.updateMany({ where: { categoryId }, data: { isActive: false, isAvailable: false } }),
      this.prisma.menuCategory.update({ where: { id: categoryId }, data: { isActive: false } }),
    ]);
    return { deleted: true };
  }

  async moveMenuItem(itemId: string, direction: 'UP' | 'DOWN') {
    const target = await this.prisma.menuItem.findUnique({ where: { id: itemId } });
    if (!target) throw new NotFoundException('Menu item not found.');

    const siblings = await this.prisma.menuItem.findMany({
      where: { categoryId: target.categoryId, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    const idx = siblings.findIndex((item) => item.id === itemId);
    if (idx === -1) return { moved: false };
    const swapIdx = direction === 'UP' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= siblings.length) return { moved: false };

    const reordered = [...siblings];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);

    await this.prisma.$transaction(
      reordered.map((item, order) =>
        this.prisma.menuItem.update({ where: { id: item.id }, data: { sortOrder: order } })
      )
    );
    return { moved: true };
  }

  async listMenuCategories() {
    return this.prisma.menuCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async createMenuCategory(dto: CreateMenuCategoryDto) {
    const baseSlug = slugify(dto.name);
    const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    return this.prisma.menuCategory.create({
      data: {
        name: dto.name.trim(),
        slug,
        group: dto.group ?? MenuGroup.INDIAN,
      },
    });
  }

  async createMenuItem(dto: CreateMenuItemDto) {
    const pricePaise = Math.round(dto.priceRupees * 100);
    const slug = `${slugify(dto.name)}-${Date.now().toString(36).slice(-4)}`;
    return this.prisma.menuItem.create({
      data: {
        categoryId: dto.categoryId,
        name: dto.name.trim(),
        slug,
        description: dto.description?.trim() || null,
        currentPricePaise: pricePaise,
        isAvailable: dto.isAvailable ?? true,
        dietaryTags: dto.dietaryTags ?? [],
        imageUrl: dto.imageUrl?.trim() || null,
        prices: { create: { pricePaise } },
      },
      include: { category: { select: { id: true, name: true } } },
    });
  }

  async updateMenuItem(itemId: string, dto: UpdateMenuItemDto) {
    const existing = await this.prisma.menuItem.findUnique({ where: { id: itemId } });
    if (!existing) throw new NotFoundException('Menu item not found.');

    const nextPricePaise = dto.priceRupees !== undefined ? Math.round(dto.priceRupees * 100) : undefined;
    return this.prisma.$transaction(async (transaction) => {
      if (nextPricePaise !== undefined && nextPricePaise !== existing.currentPricePaise) {
        await transaction.menuPriceHistory.create({
          data: { menuItemId: itemId, pricePaise: nextPricePaise },
        });
      }
      return transaction.menuItem.update({
        where: { id: itemId },
        data: {
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() || null } : {}),
          ...(nextPricePaise !== undefined ? { currentPricePaise: nextPricePaise } : {}),
          ...(dto.isAvailable !== undefined ? { isAvailable: dto.isAvailable } : {}),
          ...(dto.dietaryTags !== undefined ? { dietaryTags: dto.dietaryTags } : {}),
          ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl?.trim() || null } : {}),
        },
        include: { category: { select: { id: true, name: true } } },
      });
    });
  }

  async deleteMenuItem(itemId: string) {
    const result = await this.prisma.menuItem.updateMany({
      where: { id: itemId },
      data: { isActive: false, isAvailable: false },
    });
    if (result.count === 0) throw new NotFoundException('Menu item not found.');
    return { deleted: true };
  }

  async updateMenuAvailability(itemId: string, isAvailable: boolean) {
    const result = await this.prisma.menuItem.updateMany({
      where: { id: itemId },
      data: { isAvailable },
    });
    if (result.count === 0) throw new NotFoundException('Menu item not found.');
    return this.prisma.menuItem.findUnique({ where: { id: itemId } });
  }

  async markOrderPaid(orderId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found.');
    return this.prisma.order.update({
      where: { id: orderId },
      data: { paymentStatus: PaymentStatus.PAID },
      include: { items: true, table: true, delivery: true },
    });
  }

  listTables() {
    return this.prisma.restaurantTable.findMany({
      orderBy: { code: 'asc' },
    });
  }

  async createTable(dto: CreateTableDto) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.restaurantTable.findUnique({ where: { code } });
    if (existing) throw new ConflictException(`Table ${code} already exists.`);
    return this.prisma.restaurantTable.create({
      data: {
        code,
        displayName: dto.displayName?.trim() || code.replace(/^T/i, 'Table '),
        capacity: dto.capacity ?? 4,
      },
    });
  }

  async updateTable(tableId: string, dto: UpdateTableDto) {
    const existing = await this.prisma.restaurantTable.findUnique({ where: { id: tableId } });
    if (!existing) throw new NotFoundException('Table not found.');
    return this.prisma.restaurantTable.update({
      where: { id: tableId },
      data: {
        ...(dto.displayName !== undefined ? { displayName: dto.displayName.trim() } : {}),
        ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async deleteTable(tableId: string) {
    const existing = await this.prisma.restaurantTable.findUnique({ where: { id: tableId } });
    if (!existing) throw new NotFoundException('Table not found.');
    await this.prisma.restaurantTable.update({
      where: { id: tableId },
      data: { isActive: false },
    });
    return { deleted: true };
  }

  listShowcaseCards() {
    return this.prisma.showcaseCard.findMany({
      where: { isActive: true },
      orderBy: [{ placement: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createShowcaseCard(dto: CreateShowcaseCardDto) {
    const count = await this.prisma.showcaseCard.count({
      where: { placement: dto.placement, isActive: true },
    });
    return this.prisma.showcaseCard.create({
      data: {
        placement: dto.placement,
        title: dto.title.trim(),
        shortName: dto.shortName?.trim() || dto.title.trim().split(' ')[0],
        badge: dto.badge?.trim() || (dto.placement === 'HERO' ? 'IMPERIAL SIGNATURE' : null),
        category: dto.category.trim(),
        subtitle: dto.subtitle.trim(),
        priceRupees: dto.priceRupees ?? null,
        imageUrl: dto.imageUrl.trim(),
        isJain: dto.isJain ?? true,
        isSignature: dto.isSignature ?? false,
        sortOrder: count,
      },
    });
  }

  async updateShowcaseCard(id: string, dto: UpdateShowcaseCardDto) {
    const existing = await this.prisma.showcaseCard.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Showcase card not found.');
    return this.prisma.showcaseCard.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.shortName !== undefined ? { shortName: dto.shortName.trim() || null } : {}),
        ...(dto.badge !== undefined ? { badge: dto.badge.trim() || null } : {}),
        ...(dto.category !== undefined ? { category: dto.category.trim() } : {}),
        ...(dto.subtitle !== undefined ? { subtitle: dto.subtitle.trim() } : {}),
        ...(dto.priceRupees !== undefined ? { priceRupees: dto.priceRupees } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl.trim() } : {}),
        ...(dto.isJain !== undefined ? { isJain: dto.isJain } : {}),
        ...(dto.isSignature !== undefined ? { isSignature: dto.isSignature } : {}),
      },
    });
  }

  async moveShowcaseCard(id: string, direction: 'UP' | 'DOWN') {
    const target = await this.prisma.showcaseCard.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('Showcase card not found.');
    const siblings = await this.prisma.showcaseCard.findMany({
      where: { placement: target.placement, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const idx = siblings.findIndex((c) => c.id === id);
    if (idx === -1) return { moved: false };
    const swapIdx = direction === 'UP' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= siblings.length) return { moved: false };

    const reordered = [...siblings];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);

    await this.prisma.$transaction(
      reordered.map((card, order) =>
        this.prisma.showcaseCard.update({ where: { id: card.id }, data: { sortOrder: order } })
      )
    );
    return { moved: true };
  }

  async deleteShowcaseCard(id: string) {
    const result = await this.prisma.showcaseCard.updateMany({
      where: { id },
      data: { isActive: false },
    });
    if (result.count === 0) throw new NotFoundException('Showcase card not found.');
    return { deleted: true };
  }

  async getSettings() {
    const existing = await this.prisma.restaurantSettings.findUnique({ where: { id: 'default' } });
    if (existing) return existing;
    return this.prisma.restaurantSettings.create({ data: { id: 'default', ...DEFAULT_TAX_RULES } });
  }

  async updateSettings(dto: UpdateSettingsDto) {
    await this.getSettings();
    const cgstRateBps = dto.cgstRateBps ?? (dto.gstRateBps !== undefined ? Math.round(dto.gstRateBps / 2) : undefined);
    const sgstRateBps = dto.sgstRateBps ?? (dto.gstRateBps !== undefined ? dto.gstRateBps - Math.round(dto.gstRateBps / 2) : undefined);
    const gstRateBps =
      dto.gstRateBps ??
      (cgstRateBps !== undefined && sgstRateBps !== undefined ? cgstRateBps + sgstRateBps : undefined);

    return this.prisma.restaurantSettings.update({
      where: { id: 'default' },
      data: {
        ...(dto.restaurantName !== undefined ? { restaurantName: dto.restaurantName.trim() } : {}),
        ...(dto.legalName !== undefined ? { legalName: dto.legalName.trim() } : {}),
        ...(dto.address !== undefined ? { address: dto.address.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
        ...(dto.gstin !== undefined ? { gstin: dto.gstin.trim().toUpperCase() } : {}),
        ...(gstRateBps !== undefined ? { gstRateBps } : {}),
        ...(cgstRateBps !== undefined ? { cgstRateBps } : {}),
        ...(sgstRateBps !== undefined ? { sgstRateBps } : {}),
        ...(dto.serviceChargeBps !== undefined ? { serviceChargeBps: dto.serviceChargeBps } : {}),
        ...(dto.invoicePrefix !== undefined ? { invoicePrefix: dto.invoicePrefix.trim().toUpperCase() } : {}),
      },
    });
  }

  listInvoices() {
    return this.prisma.invoice.findMany({
      orderBy: { issuedAt: 'desc' },
      take: 100,
    });
  }

  async issueOrderInvoice(orderId: string) {
    const existing = await this.prisma.invoice.findUnique({ where: { orderId } });
    if (existing) return existing;

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { table: { select: { code: true } }, payments: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    if (!order) throw new NotFoundException('Order not found.');
    const settings = await this.getSettings();
    const year = new Date().getFullYear();
    const count = await this.prisma.invoice.count();
    const invoiceNumber = formatInvoiceNumber(settings.invoicePrefix, year, count + 1);

    return this.prisma.invoice.create({
      data: {
        invoiceNumber,
        orderId: order.id,
        orderNumber: order.orderNumber,
        tableCode: order.table?.code ?? null,
        restaurantName: settings.legalName || settings.restaurantName,
        restaurantAddress: settings.address,
        gstin: settings.gstin,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        subtotalPaise: order.subtotalPaise,
        discountPaise: order.discountPaise,
        serviceChargePaise: order.serviceChargePaise,
        gstRateBps: order.gstRateBps,
        cgstPaise: order.cgstPaise,
        sgstPaise: order.sgstPaise,
        taxPaise: order.taxPaise,
        totalPaise: order.totalPaise,
        paymentMethod: order.payments[0]?.provider || order.paymentMethod,
        paymentStatus: order.paymentStatus,
      },
    });
  }

  async refundOrder(orderId: string, reason?: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: { where: { status: PaymentStatus.PAID }, orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.paymentStatus !== PaymentStatus.PAID) {
      throw new BadRequestException('Only paid orders can be refunded.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const updatedOrder = await transaction.order.update({
        where: { id: orderId },
        data: { paymentStatus: PaymentStatus.REFUNDED },
      });
      if (order.payments[0]) {
        await transaction.payment.update({
          where: { id: order.payments[0].id },
          data: { status: PaymentStatus.REFUNDED },
        });
        await transaction.paymentEvent.create({
          data: {
            paymentId: order.payments[0].id,
            eventType: 'payment.refunded',
            payload: { reason: reason?.trim() || 'Admin refund', refundedAt: new Date().toISOString() },
          },
        });
      }
      await transaction.invoice.updateMany({
        where: { orderId },
        data: { paymentStatus: PaymentStatus.REFUNDED },
      });
      return updatedOrder;
    });
  }

  async getDeliverySettings() {
    return this.prisma.restaurantDeliverySettings.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        restaurantLat: 11.9328,
        restaurantLng: 79.8315,
        maxRadiusKm: 7,
      },
      update: {},
    });
  }

  async updateDeliverySettings(dto: UpdateDeliverySettingsDto) {
    await this.getDeliverySettings();
    return this.prisma.restaurantDeliverySettings.update({
      where: { id: 'default' },
      data: {
        ...(dto.restaurantLat !== undefined ? { restaurantLat: dto.restaurantLat } : {}),
        ...(dto.restaurantLng !== undefined ? { restaurantLng: dto.restaurantLng } : {}),
        ...(dto.maxRadiusKm !== undefined ? { maxRadiusKm: dto.maxRadiusKm } : {}),
        ...(dto.minOrderPaise !== undefined ? { minOrderPaise: dto.minOrderPaise } : {}),
        ...(dto.packagingChargePaise !== undefined ? { packagingChargePaise: dto.packagingChargePaise } : {}),
        ...(dto.deliveryFeePaise !== undefined ? { deliveryFeePaise: dto.deliveryFeePaise } : {}),
        ...(dto.freeDeliveryThresholdPaise !== undefined
          ? { freeDeliveryThresholdPaise: dto.freeDeliveryThresholdPaise }
          : {}),
        ...(dto.maxActiveOrders !== undefined ? { maxActiveOrders: dto.maxActiveOrders } : {}),
        ...(dto.defaultPrepMinutes !== undefined ? { defaultPrepMinutes: dto.defaultPrepMinutes } : {}),
        ...(dto.onlineOrderingEnabled !== undefined ? { onlineOrderingEnabled: dto.onlineOrderingEnabled } : {}),
        ...(dto.busyMode !== undefined ? { busyMode: dto.busyMode } : {}),
        ...(dto.codEnabled !== undefined ? { codEnabled: dto.codEnabled } : {}),
        ...(dto.codMaxPaise !== undefined ? { codMaxPaise: dto.codMaxPaise } : {}),
      },
    });
  }

  listRiders() {
    return this.prisma.deliveryPartner.findMany({
      include: {
        assignments: {
          where: { status: { in: [DeliveryStatus.ASSIGNED, DeliveryStatus.PICKED_UP, DeliveryStatus.IN_TRANSIT] } },
          select: { id: true, orderId: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRider(dto: CreateRiderDto) {
    const phone = dto.phone.trim();
    const existing = await this.prisma.deliveryPartner.findUnique({ where: { phone } });
    if (existing) throw new ConflictException('A rider with this phone number already exists.');

    return this.prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { phone } });
      if (!user && dto.email?.trim()) {
        user = await tx.user.findUnique({ where: { email: dto.email.trim().toLowerCase() } });
      }
      if (!user) {
        user = await tx.user.create({
          data: {
            name: dto.name.trim(),
            phone,
            ...(dto.email?.trim() ? { email: dto.email.trim().toLowerCase() } : {}),
            role: 'RIDER',
          },
        });
      } else if (user.role === 'CUSTOMER') {
        user = await tx.user.update({
          where: { id: user.id },
          data: { role: 'RIDER', name: user.name || dto.name.trim() },
        });
      }

      return tx.deliveryPartner.create({
        data: {
          userId: user.id,
          name: dto.name.trim(),
          phone,
          vehicleType: dto.vehicleType?.trim() || 'Bike',
          vehicleNumber: dto.vehicleNumber?.trim() || null,
          isActive: true,
          isAvailable: true,
        },
      });
    });
  }

  async updateRider(id: string, dto: UpdateRiderDto) {
    const existing = await this.prisma.deliveryPartner.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Rider not found.');
    return this.prisma.deliveryPartner.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
        ...(dto.vehicleType !== undefined ? { vehicleType: dto.vehicleType.trim() } : {}),
        ...(dto.vehicleNumber !== undefined ? { vehicleNumber: dto.vehicleNumber?.trim() || null } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.isAvailable !== undefined ? { isAvailable: dto.isAvailable } : {}),
      },
    });
  }

  async assignRider(orderId: string, dto: AssignRiderDto, staffId: string) {
    const [order, partner] = await Promise.all([
      this.prisma.order.findUnique({ where: { id: orderId } }),
      this.prisma.deliveryPartner.findUnique({ where: { id: dto.partnerId } }),
    ]);
    if (!order) throw new NotFoundException('Order not found.');
    if (order.channel !== 'ONLINE_DELIVERY') {
      throw new BadRequestException('Riders can only be assigned to online delivery orders.');
    }
    if (!partner || !partner.isActive) {
      throw new BadRequestException('Selected delivery partner is inactive or not found.');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.deliveryAssignment.upsert({
        where: { orderId },
        create: {
          orderId,
          partnerId: partner.id,
          status: DeliveryStatus.ASSIGNED,
        },
        update: {
          partnerId: partner.id,
          status: DeliveryStatus.ASSIGNED,
          assignedAt: new Date(),
        },
      });
      await tx.delivery.upsert({
        where: { orderId },
        create: {
          orderId,
          status: DeliveryStatus.ASSIGNED,
          driverName: partner.name,
          driverPhone: partner.phone,
        },
        update: {
          status: DeliveryStatus.ASSIGNED,
          driverName: partner.name,
          driverPhone: partner.phone,
        },
      });
      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.OUT_FOR_DELIVERY },
        include: {
          items: true,
          delivery: true,
          deliveryAssignment: { include: { partner: true } },
        },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          status: OrderStatus.OUT_FOR_DELIVERY,
          note: `Assigned to rider ${partner.name} (${partner.phone})`,
          changedById: staffId,
        },
      });
      return updated;
    });
  }

  async getDeliveryAnalytics() {
    const [onlineOrders, assignments] = await Promise.all([
      this.prisma.order.findMany({
        where: { channel: 'ONLINE_DELIVERY' },
        select: {
          id: true,
          status: true,
          paymentMethod: true,
          paymentStatus: true,
          totalPaise: true,
          createdAt: true,
        },
      }),
      this.prisma.deliveryAssignment.findMany({
        select: { status: true, codCollectedPaise: true },
      }),
    ]);

    const totalOrders = onlineOrders.length;
    const completed = onlineOrders.filter((o) => o.status === OrderStatus.COMPLETED);
    const cancelledOrFailed = onlineOrders.filter(
      (o) =>
        o.status === OrderStatus.CANCELLED ||
        o.status === OrderStatus.REJECTED ||
        o.status === OrderStatus.DELIVERY_FAILED,
    );
    const activeOrders = onlineOrders.filter(
      (o) =>
        o.status !== OrderStatus.COMPLETED &&
        o.status !== OrderStatus.CANCELLED &&
        o.status !== OrderStatus.REJECTED &&
        o.status !== OrderStatus.DELIVERY_FAILED,
    );
    const totalRevenuePaise = completed.reduce((s, o) => s + o.totalPaise, 0);
    const avgOrderValuePaise = completed.length ? Math.round(totalRevenuePaise / completed.length) : 0;
    const codCollectedPaise = assignments.reduce((s, a) => s + a.codCollectedPaise, 0);
    const phonePePaidPaise = completed
      .filter((o) => o.paymentMethod === 'PHONEPE' && o.paymentStatus === PaymentStatus.PAID)
      .reduce((s, o) => s + o.totalPaise, 0);

    return {
      totalOrders,
      activeOrdersCount: activeOrders.length,
      completedCount: completed.length,
      cancelledOrFailedCount: cancelledOrFailed.length,
      cancellationRatePercent: totalOrders ? Math.round((cancelledOrFailed.length / totalOrders) * 1000) / 10 : 0,
      totalRevenuePaise,
      avgOrderValuePaise,
      codCollectedPaise,
      phonePePaidPaise,
    };
  }
}
