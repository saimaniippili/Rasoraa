import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DeliveryStatus, OrderStatus, PaymentStatus } from '@prisma/client';
import { EmailService } from '../notifications/email.service.js';
import { OrderEventsService } from '../notifications/order-events.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { DEFAULT_TAX_RULES, formatInvoiceNumber } from '../orders/billing.utils.js';

@Injectable()
export class RiderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly orderEvents: OrderEventsService,
  ) {}

  async getProfileAndAssignments(userId: string) {
    const partner = await this.prisma.deliveryPartner.findUnique({
      where: { userId },
      include: {
        assignments: {
          include: {
            order: {
              include: {
                items: true,
              },
            },
          },
          orderBy: { assignedAt: 'desc' },
          take: 50,
        },
      },
    });
    if (!partner) {
      throw new ForbiddenException('This account is not registered as an active RASORAA delivery partner.');
    }
    return partner;
  }

  async toggleAvailability(userId: string, isAvailable: boolean) {
    const partner = await this.prisma.deliveryPartner.findUnique({ where: { userId } });
    if (!partner) throw new ForbiddenException('Rider profile not found.');
    return this.prisma.deliveryPartner.update({
      where: { id: partner.id },
      data: { isAvailable },
    });
  }

  private async verifyOwnership(userId: string, assignmentId: string) {
    const [partner, assignment] = await Promise.all([
      this.prisma.deliveryPartner.findUnique({ where: { userId } }),
      this.prisma.deliveryAssignment.findUnique({
        where: { id: assignmentId },
        include: { order: true },
      }),
    ]);
    if (!partner) throw new ForbiddenException('Rider profile not found.');
    if (!assignment) throw new NotFoundException('Delivery assignment not found.');
    if (assignment.partnerId !== partner.id) {
      throw new ForbiddenException('You can only update deliveries assigned to you.');
    }
    return { partner, assignment };
  }

  async confirmPickup(userId: string, assignmentId: string) {
    const { assignment } = await this.verifyOwnership(userId, assignmentId);
    const now = new Date();
    const completedAssignment = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.deliveryAssignment.update({
        where: { id: assignment.id },
        data: { status: DeliveryStatus.PICKED_UP, pickedUpAt: now },
      });
      await tx.delivery.updateMany({
        where: { orderId: assignment.orderId },
        data: { status: DeliveryStatus.IN_TRANSIT, pickedUpAt: now },
      });
      await tx.order.update({
        where: { id: assignment.orderId },
        data: { status: OrderStatus.OUT_FOR_DELIVERY },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: assignment.orderId,
          status: OrderStatus.OUT_FOR_DELIVERY,
          note: 'Picked up by delivery partner',
          changedById: userId,
        },
      });
      return updated;
    });

    const fullOrder = await this.prisma.order.findUnique({
      where: { id: assignment.orderId },
      include: { items: true, table: true, delivery: true, deliveryAssignment: { include: { partner: true } }, invoice: true, user: { select: { email: true } } },
    });
    if (fullOrder) {
      this.orderEvents.emit({
        type: 'order.updated',
        orderId: fullOrder.id,
        orderNumber: fullOrder.orderNumber,
        channel: fullOrder.channel,
        status: fullOrder.status,
        order: fullOrder,
      });
    }
    const toEmail = fullOrder?.customerEmail || fullOrder?.user?.email;
    if (fullOrder && toEmail) {
      this.emailService
        .sendThankYouAndReceipt({
          toEmail,
          customerName: fullOrder.customerName,
          orderNumber: fullOrder.orderNumber,
          invoiceNumber: fullOrder.invoice?.invoiceNumber,
          subtotalPaise: fullOrder.subtotalPaise,
          cgstPaise: fullOrder.cgstPaise,
          sgstPaise: fullOrder.sgstPaise,
          totalPaise: fullOrder.totalPaise,
          paymentMethod: fullOrder.paymentMethod,
          items: fullOrder.items,
        })
        .catch(() => undefined);
    }

    return completedAssignment;
  }

  async confirmDelivery(userId: string, assignmentId: string, codCollectedPaise?: number) {
    const { assignment } = await this.verifyOwnership(userId, assignmentId);
    const now = new Date();
    const isCod = assignment.order.paymentMethod === 'ON_DELIVERY';
    const collected = isCod ? (codCollectedPaise ?? assignment.order.totalPaise) : 0;

    const completedAssignment = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.deliveryAssignment.update({
        where: { id: assignment.id },
        data: {
          status: DeliveryStatus.DELIVERED,
          deliveredAt: now,
          ...(isCod ? { codCollectedPaise: collected, codCollectedAt: now } : {}),
        },
      });
      await tx.delivery.updateMany({
        where: { orderId: assignment.orderId },
        data: { status: DeliveryStatus.DELIVERED, deliveredAt: now },
      });
      await tx.order.update({
        where: { id: assignment.orderId },
        data: {
          status: OrderStatus.COMPLETED,
          ...(isCod ? { paymentStatus: PaymentStatus.PAID } : {}),
        },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: assignment.orderId,
          status: OrderStatus.COMPLETED,
          note: isCod ? 'Delivered & COD collected by rider' : 'Delivered by rider',
          changedById: userId,
        },
      });
      if (isCod) {
        await tx.payment.updateMany({
          where: { orderId: assignment.orderId, provider: 'COD' },
          data: { status: PaymentStatus.PAID },
        });
        const existingInvoice = await tx.invoice.findUnique({ where: { orderId: assignment.orderId } });
        if (!existingInvoice) {
          const settings =
            (await tx.restaurantSettings.findUnique({ where: { id: 'default' } })) ??
            (await tx.restaurantSettings.create({ data: { id: 'default', ...DEFAULT_TAX_RULES } }));
          const count = await tx.invoice.count();
          await tx.invoice.create({
            data: {
              invoiceNumber: formatInvoiceNumber(settings.invoicePrefix, new Date().getFullYear(), count + 1),
              orderId: assignment.orderId,
              orderNumber: assignment.order.orderNumber,
              tableCode: null,
              restaurantName: settings.legalName || settings.restaurantName,
              restaurantAddress: settings.address,
              gstin: settings.gstin,
              customerName: assignment.order.customerName,
              customerPhone: assignment.order.customerPhone,
              deliveryAddress: assignment.order.deliveryAddress ?? undefined,
              subtotalPaise: assignment.order.subtotalPaise,
              discountPaise: assignment.order.discountPaise,
              serviceChargePaise: assignment.order.serviceChargePaise,
              gstRateBps: assignment.order.gstRateBps,
              cgstPaise: assignment.order.cgstPaise,
              sgstPaise: assignment.order.sgstPaise,
              taxPaise: assignment.order.taxPaise,
              totalPaise: assignment.order.totalPaise,
              paymentMethod: 'COD',
              paymentStatus: PaymentStatus.PAID,
            },
          });
        }
      }
      return updated;
    });

    const fullOrder = await this.prisma.order.findUnique({
      where: { id: assignment.orderId },
      include: { items: true, table: true, delivery: true, deliveryAssignment: { include: { partner: true } }, invoice: true, user: { select: { email: true } } },
    });
    if (fullOrder) {
      this.orderEvents.emit({
        type: 'order.updated',
        orderId: fullOrder.id,
        orderNumber: fullOrder.orderNumber,
        channel: fullOrder.channel,
        status: fullOrder.status,
        order: fullOrder,
      });
    }
    const toEmail = fullOrder?.customerEmail || fullOrder?.user?.email;
    if (fullOrder && toEmail) {
      this.emailService
        .sendThankYouAndReceipt({
          toEmail,
          customerName: fullOrder.customerName,
          orderNumber: fullOrder.orderNumber,
          invoiceNumber: fullOrder.invoice?.invoiceNumber,
          subtotalPaise: fullOrder.subtotalPaise,
          cgstPaise: fullOrder.cgstPaise,
          sgstPaise: fullOrder.sgstPaise,
          totalPaise: fullOrder.totalPaise,
          paymentMethod: fullOrder.paymentMethod,
          items: fullOrder.items,
        })
        .catch(() => undefined);
    }

    return completedAssignment;
  }

  async markFailed(userId: string, assignmentId: string, reason?: string) {
    if (!reason?.trim()) {
      throw new BadRequestException('Please provide a reason why the delivery failed.');
    }
    const { assignment } = await this.verifyOwnership(userId, assignmentId);
    const completedAssignment = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.deliveryAssignment.update({
        where: { id: assignment.id },
        data: { status: DeliveryStatus.FAILED, failedReason: reason.trim() },
      });
      await tx.delivery.updateMany({
        where: { orderId: assignment.orderId },
        data: { status: DeliveryStatus.FAILED },
      });
      await tx.order.update({
        where: { id: assignment.orderId },
        data: { status: OrderStatus.DELIVERY_FAILED },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: assignment.orderId,
          status: OrderStatus.DELIVERY_FAILED,
          note: `Delivery failed: ${reason.trim()}`,
          changedById: userId,
        },
      });
      return updated;
    });

    const fullOrder = await this.prisma.order.findUnique({
      where: { id: assignment.orderId },
      include: { items: true, table: true, delivery: true, deliveryAssignment: { include: { partner: true } }, invoice: true, user: { select: { email: true } } },
    });
    if (fullOrder) {
      this.orderEvents.emit({
        type: 'order.updated',
        orderId: fullOrder.id,
        orderNumber: fullOrder.orderNumber,
        channel: fullOrder.channel,
        status: fullOrder.status,
        order: fullOrder,
      });
    }
    const toEmail = fullOrder?.customerEmail || fullOrder?.user?.email;
    if (fullOrder && toEmail) {
      this.emailService
        .sendThankYouAndReceipt({
          toEmail,
          customerName: fullOrder.customerName,
          orderNumber: fullOrder.orderNumber,
          invoiceNumber: fullOrder.invoice?.invoiceNumber,
          subtotalPaise: fullOrder.subtotalPaise,
          cgstPaise: fullOrder.cgstPaise,
          sgstPaise: fullOrder.sgstPaise,
          totalPaise: fullOrder.totalPaise,
          paymentMethod: fullOrder.paymentMethod,
          items: fullOrder.items,
        })
        .catch(() => undefined);
    }

    return completedAssignment;
  }
}
