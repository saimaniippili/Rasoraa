import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { OrderChannel, OrderPaymentMethod, OrderStatus, PaymentStatus, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmailService } from '../notifications/email.service.js';
import { OrderEventsService } from '../notifications/order-events.service.js';
import { DeliveryService } from '../delivery/delivery.service.js';
import { CreateOrderDto } from './create-order.dto.js';
import { calculateGstBreakup, DEFAULT_TAX_RULES, formatInvoiceNumber } from './billing.utils.js';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly emailService: EmailService,
    private readonly orderEvents: OrderEventsService,
    private readonly deliveryService: DeliveryService,
  ) {}

  async create(dto: CreateOrderDto, idempotencyKey?: string, userId?: string) {
    if (idempotencyKey) {
      const existing = await this.prisma.order.findUnique({
        where: { idempotencyKey },
        include: { items: true, delivery: true, deliveryAssignment: { include: { partner: true } } },
      });
      if (existing) return existing;
    }

    const menuIds = [...new Set(dto.items.map((l) => l.menuItemId))];
    const menuItems = await this.prisma.menuItem.findMany({
      where: { id: { in: menuIds }, isActive: true, isAvailable: true },
      include: {
        optionGroups: {
          include: {
            options: { where: { isAvailable: true } },
          },
        },
      },
    });
    if (menuItems.length !== menuIds.length) {
      throw new BadRequestException('One or more dishes are unavailable. Refresh the menu and try again.');
    }
    const menuById = new Map(menuItems.map((m) => [m.id, m]));

    const paymentMethod =
      dto.paymentMethod ??
      (dto.channel === OrderChannel.ONLINE_DELIVERY
        ? OrderPaymentMethod.ON_DELIVERY
        : OrderPaymentMethod.AT_RESTAURANT);

    let tableId: string | undefined;
    if (dto.channel === OrderChannel.DINE_IN_QR) {
      const table = await this.prisma.restaurantTable.findUnique({ where: { code: dto.tableCode } });
      if (!table?.isActive) throw new NotFoundException('The table QR code is invalid or inactive.');
      tableId = table.id;
    }

    const orderLines = dto.items.map((line) => {
      const item = menuById.get(line.menuItemId)!;
      const optionById = new Map(
        item.optionGroups.flatMap((g) => g.options.map((o) => [o.id, { ...o, groupName: g.name }])),
      );
      const selectedOptions = (line.selectedOptionIds ?? [])
        .map((id) => optionById.get(id))
        .filter((o): o is NonNullable<typeof o> => Boolean(o))
        .map((o) => ({
          id: o.id,
          groupName: o.groupName,
          name: o.name,
          priceDeltaPaise: o.priceDeltaPaise,
        }));
      const optionsPaise = selectedOptions.reduce((sum, opt) => sum + opt.priceDeltaPaise, 0);
      const unitWithOptions = item.currentPricePaise + optionsPaise;
      return {
        menuItemId: item.id,
        itemName: item.name,
        quantity: line.quantity,
        unitPricePaise: item.currentPricePaise,
        optionsPaise,
        lineTotalPaise: unitWithOptions * line.quantity,
        selectedOptions: selectedOptions.length > 0 ? selectedOptions : undefined,
        specialInstructions: line.specialInstructions?.trim() || undefined,
      };
    });

    const subtotalPaise = orderLines.reduce((sum, line) => sum + line.lineTotalPaise, 0);
    const settings = await this.getOrCreateSettings();

    let resolvedAddressId: string | undefined;
    let deliveryAddress: Prisma.InputJsonValue | undefined;
    let packagingChargePaise = 0;
    let deliveryFeePaise = 0;
    let estimatedDeliveryAt: Date | undefined;

    if (dto.channel === OrderChannel.ONLINE_DELIVERY) {
      const deliverySettings = await this.deliveryService.getDeliverySettings();
      if (!deliverySettings.onlineOrderingEnabled) {
        throw new BadRequestException('Online delivery is currently paused by the restaurant.');
      }
      if (subtotalPaise < deliverySettings.minOrderPaise) {
        throw new BadRequestException(
          `Minimum order value for delivery is ₹${Math.ceil(deliverySettings.minOrderPaise / 100)}.`,
        );
      }

      if (dto.addressId) {
        if (!userId) throw new ForbiddenException('Sign in to use a saved delivery address.');
        const saved = await this.prisma.userAddress.findUnique({ where: { id: dto.addressId } });
        if (!saved) throw new NotFoundException('Saved address not found.');
        if (saved.userId !== userId) throw new ForbiddenException('You do not have access to that address.');
        const zone = this.deliveryService.evaluateZone(deliverySettings, {
          latitude: saved.latitude,
          longitude: saved.longitude,
          postalCode: saved.postalCode,
          subtotalPaise,
        });
        if (!zone.serviceable) {
          throw new BadRequestException(zone.reason || 'Selected address is outside our delivery zone.');
        }
        resolvedAddressId = saved.id;
        deliveryAddress = {
          label: saved.label ?? 'HOME',
          recipient: saved.recipient,
          phone: saved.phone,
          line1: saved.line1,
          ...(saved.line2 ? { line2: saved.line2 } : {}),
          ...(saved.landmark ? { landmark: saved.landmark } : {}),
          city: saved.city,
          state: saved.state,
          postalCode: saved.postalCode,
          ...(saved.latitude !== null ? { latitude: saved.latitude } : {}),
          ...(saved.longitude !== null ? { longitude: saved.longitude } : {}),
        };
        packagingChargePaise = zone.packagingChargePaise;
        deliveryFeePaise = zone.deliveryFeePaise;
      } else if (dto.deliveryAddress) {
        const zone = this.deliveryService.evaluateZone(deliverySettings, {
          latitude: dto.deliveryAddress.latitude,
          longitude: dto.deliveryAddress.longitude,
          postalCode: dto.deliveryAddress.postalCode,
          subtotalPaise,
        });
        if (!zone.serviceable) {
          throw new BadRequestException(zone.reason || 'Delivery address is outside our 7 km zone.');
        }
        deliveryAddress = {
          recipient: dto.deliveryAddress.recipient,
          phone: dto.deliveryAddress.phone,
          line1: dto.deliveryAddress.line1,
          ...(dto.deliveryAddress.line2 ? { line2: dto.deliveryAddress.line2 } : {}),
          ...(dto.deliveryAddress.landmark ? { landmark: dto.deliveryAddress.landmark } : {}),
          city: dto.deliveryAddress.city,
          state: dto.deliveryAddress.state,
          postalCode: dto.deliveryAddress.postalCode,
          ...(dto.deliveryAddress.latitude !== undefined ? { latitude: dto.deliveryAddress.latitude } : {}),
          ...(dto.deliveryAddress.longitude !== undefined ? { longitude: dto.deliveryAddress.longitude } : {}),
        };
        packagingChargePaise = zone.packagingChargePaise;
        deliveryFeePaise = zone.deliveryFeePaise;
      } else {
        throw new BadRequestException('Please select or enter a delivery address.');
      }

      if (paymentMethod === OrderPaymentMethod.ON_DELIVERY) {
        if (!deliverySettings.codEnabled) {
          throw new BadRequestException('Cash on Delivery is currently disabled. Please pay via PhonePe / UPI.');
        }
        if (subtotalPaise > deliverySettings.codMaxPaise) {
          throw new BadRequestException(
            `Cash on Delivery is available up to ₹${Math.floor(deliverySettings.codMaxPaise / 100)}. Please use PhonePe / UPI.`,
          );
        }
      }

      estimatedDeliveryAt = new Date(Date.now() + (deliverySettings.defaultPrepMinutes + 20) * 60_000);
    }

    const billing = calculateGstBreakup(subtotalPaise, settings);
    const finalTotalPaise = billing.totalPaise + packagingChargePaise + deliveryFeePaise;
    const orderNumber =
      'RSR-' + Date.now().toString(36).toUpperCase() + '-' + randomBytes(3).toString('hex').toUpperCase();

    const createdOrder = await this.prisma.$transaction(async (transaction) => {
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
          addressId: resolvedAddressId,
          deliveryAddress,
          subtotalPaise: billing.subtotalPaise,
          packagingChargePaise,
          deliveryFeePaise,
          discountPaise: billing.discountPaise,
          serviceChargePaise: dto.channel === OrderChannel.ONLINE_DELIVERY ? 0 : billing.serviceChargePaise,
          gstRateBps: billing.gstRateBps,
          cgstPaise: billing.cgstPaise,
          sgstPaise: billing.sgstPaise,
          taxPaise: billing.taxPaise,
          totalPaise:
            dto.channel === OrderChannel.ONLINE_DELIVERY
              ? subtotalPaise + packagingChargePaise + deliveryFeePaise + billing.taxPaise
              : finalTotalPaise,
          estimatedDeliveryAt,
          notes: dto.notes?.trim(),
          idempotencyKey,
          items: { create: orderLines },
        },
      });
      await transaction.orderStatusHistory.create({
        data: { orderId: order.id, status: OrderStatus.CREATED, note: 'Order received' },
      });
      if (dto.channel === OrderChannel.ONLINE_DELIVERY) {
        await transaction.delivery.create({ data: { orderId: order.id, estimatedAt: estimatedDeliveryAt } });
        await transaction.payment.create({
          data: {
            orderId: order.id,
            provider: paymentMethod === OrderPaymentMethod.PHONEPE ? 'PHONEPE' : 'COD',
            status: PaymentStatus.PENDING,
            amountPaise: order.totalPaise,
          },
        });
      }
      return transaction.order.findUniqueOrThrow({
        where: { id: order.id },
        include: {
          items: true,
          table: true,
          delivery: true,
          deliveryAssignment: { include: { partner: true } },
          invoice: true,
          payments: { orderBy: { createdAt: 'desc' }, take: 3 },
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
      });
    });

    this.orderEvents.emit({
      type: 'order.created',
      orderId: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      channel: createdOrder.channel,
      status: createdOrder.status,
      order: createdOrder,
    });

    return createdOrder;
  }

  private async getOrCreateSettings() {
    const existing = await this.prisma.restaurantSettings.findUnique({ where: { id: 'default' } });
    if (existing) return existing;
    return this.prisma.restaurantSettings.create({
      data: {
        id: 'default',
        ...DEFAULT_TAX_RULES,
      },
    });
  }

  private async issueInvoiceInTx(
    transaction: Prisma.TransactionClient,
    orderId: string,
    paymentMethodLabel: string,
    paymentStatus: PaymentStatus,
  ) {
    const existingInvoice = await transaction.invoice.findUnique({ where: { orderId } });
    if (existingInvoice) {
      if (existingInvoice.paymentStatus !== paymentStatus) {
        return transaction.invoice.update({
          where: { id: existingInvoice.id },
          data: { paymentStatus, paymentMethod: paymentMethodLabel },
        });
      }
      return existingInvoice;
    }

    const order = await transaction.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { table: { select: { code: true } } },
    });
    const settings =
      (await transaction.restaurantSettings.findUnique({ where: { id: 'default' } })) ??
      (await transaction.restaurantSettings.create({ data: { id: 'default', ...DEFAULT_TAX_RULES } }));

    const year = new Date().getFullYear();
    const count = await transaction.invoice.count();
    const invoiceNumber = formatInvoiceNumber(settings.invoicePrefix, year, count + 1);

    return transaction.invoice.create({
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
        deliveryAddress: order.deliveryAddress ?? undefined,
        subtotalPaise: order.subtotalPaise,
        discountPaise: order.discountPaise,
        serviceChargePaise: order.serviceChargePaise,
        gstRateBps: order.gstRateBps,
        cgstPaise: order.cgstPaise,
        sgstPaise: order.sgstPaise,
        taxPaise: order.taxPaise,
        totalPaise: order.totalPaise,
        paymentMethod: paymentMethodLabel,
        paymentStatus,
      },
    });
  }

  async payOrder(orderId: string, userId: string, role: UserRole, method = 'UPI') {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, table: true, invoice: true },
    });
    if (!order) throw new NotFoundException('Order not found.');
    const isStaff = role === UserRole.STAFF || role === UserRole.ADMIN;
    if (order.userId && order.userId !== userId && !isStaff) {
      throw new ForbiddenException('You are not authorized to pay for this order.');
    }
    if (order.paymentStatus === PaymentStatus.PAID) {
      return order;
    }

    const normalizedMethod = ['UPI', 'CARD', 'WALLET', 'CASH'].includes(method.toUpperCase())
      ? method.toUpperCase()
      : 'UPI';
    const providerPaymentId = `PAY-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;

    return this.prisma.$transaction(async (transaction) => {
      // Atomic conditional guard prevents duplicate payments on concurrent requests
      const updated = await transaction.order.updateMany({
        where: { id: order.id, paymentStatus: { not: PaymentStatus.PAID } },
        data: { paymentStatus: PaymentStatus.PAID },
      });
      if (updated.count === 0) {
        return transaction.order.findUniqueOrThrow({
          where: { id: order.id },
          include: { items: true, table: true, payments: true, invoice: true },
        });
      }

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
      await this.issueInvoiceInTx(transaction, order.id, normalizedMethod, PaymentStatus.PAID);
      return transaction.order.findUniqueOrThrow({
        where: { id: order.id },
        include: { items: true, table: true, payments: true, invoice: true, user: { select: { email: true } } },
      });
    }).then((paidOrder) => {
      void this.trySendReceiptEmail(paidOrder, normalizedMethod);
      return paidOrder;
    });
  }

  private async trySendReceiptEmail(
    order: {
      orderNumber: string;
      customerName: string;
      customerEmail?: string | null;
      subtotalPaise: number;
      cgstPaise: number;
      sgstPaise: number;
      totalPaise: number;
      table?: { code: string } | null;
      user?: { email?: string | null } | null;
      invoice?: { invoiceNumber: string } | null;
      items: { itemName: string; quantity: number; lineTotalPaise: number }[];
    },
    paymentMethod: string,
  ) {
    const recipient = order.customerEmail?.trim() || order.user?.email?.trim();
    if (!recipient) return;
    await this.emailService
      .sendThankYouAndReceipt({
        toEmail: recipient,
        customerName: order.customerName,
        orderNumber: order.orderNumber,
        invoiceNumber: order.invoice?.invoiceNumber,
        tableCode: order.table?.code,
        subtotalPaise: order.subtotalPaise,
        cgstPaise: order.cgstPaise,
        sgstPaise: order.sgstPaise,
        totalPaise: order.totalPaise,
        paymentMethod,
        items: order.items,
      })
      .catch(() => undefined);
  }

  async getOrderStatus(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        table: { select: { code: true, displayName: true } },
        delivery: true,
        deliveryAssignment: {
          include: {
            partner: {
              select: { id: true, name: true, phone: true, vehicleType: true, vehicleNumber: true },
            },
          },
        },
        statusHistory: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { createdAt: 'desc' }, take: 5 },
        invoice: true,
      },
    });
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }

  private getPhonePeConfig() {
    const merchantId = this.config.get<string>('PHONEPE_MERCHANT_ID', '').trim();
    const saltKey = this.config.get<string>('PHONEPE_SALT_KEY', '').trim();
    const saltIndex = this.config.get<string>('PHONEPE_SALT_INDEX', '1').trim();
    const env = this.config.get<string>('PHONEPE_ENV', 'SANDBOX').toUpperCase();
    const baseUrl =
      env === 'PRODUCTION'
        ? 'https://api.phonepe.com/apis/hermes'
        : 'https://api-preprod.phonepe.com/apis/pg-sandbox';
    return { merchantId, saltKey, saltIndex, baseUrl, configured: Boolean(merchantId && saltKey) };
  }

  async initiatePhonePePayment(orderId: string, redirectUrl?: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { table: true },
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.paymentStatus === PaymentStatus.PAID) {
      return { alreadyPaid: true, orderId: order.id };
    }

    const merchantTransactionId = `RSRPG${Date.now().toString(36).toUpperCase()}${randomBytes(2).toString('hex').toUpperCase()}`;
    await this.prisma.payment.create({
      data: {
        orderId: order.id,
        provider: 'PHONEPE',
        providerOrderId: merchantTransactionId,
        status: PaymentStatus.PENDING,
        amountPaise: order.totalPaise,
        currency: 'INR',
      },
    });

    const cfg = this.getPhonePeConfig();
    if (!cfg.configured) {
      return {
        mode: 'SANDBOX_DEMO' as const,
        merchantTransactionId,
        amountPaise: order.totalPaise,
        orderNumber: order.orderNumber,
      };
    }

    const rawOrigin = this.config.get<string>('PUBLIC_WEB_URL', '') || this.config.get<string>('WEB_ORIGIN', 'https://rasoraa.com');
    const safeWebOrigin = rawOrigin.startsWith('http') ? rawOrigin.split(',')[0].trim() : 'https://rasoraa.com';
    const apiOrigin = this.config.get<string>('PUBLIC_API_URL', 'https://rasoraa-api.onrender.com');
    const targetRedirect =
      redirectUrl ||
      `${safeWebOrigin}/order?table=${encodeURIComponent(order.table?.code || 'T01')}&txnId=${encodeURIComponent(merchantTransactionId)}`;

    const payload = {
      merchantId: cfg.merchantId,
      merchantTransactionId,
      merchantUserId: order.userId || order.customerPhone,
      amount: order.totalPaise,
      redirectUrl: targetRedirect,
      redirectMode: 'REDIRECT',
      callbackUrl: `${apiOrigin}/api/orders/phonepe/callback`,
      mobileNumber: order.customerPhone.replace(/\D/g, '').slice(-10),
      paymentInstrument: { type: 'PAY_PAGE' },
    };

    const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
    const checksum =
      createHash('sha256')
        .update(base64Payload + '/pg/v1/pay' + cfg.saltKey)
        .digest('hex') +
      '###' +
      cfg.saltIndex;

    const res = await fetch(`${cfg.baseUrl}/pg/v1/pay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-VERIFY': checksum,
      },
      body: JSON.stringify({ request: base64Payload }),
    });
    const data = (await res.json()) as {
      success?: boolean;
      message?: string;
      data?: { instrumentResponse?: { redirectInfo?: { url?: string } } };
    };
    const payUrl = data?.data?.instrumentResponse?.redirectInfo?.url;
    if (!res.ok || !data?.success || !payUrl) {
      throw new BadRequestException(data?.message || 'Could not initiate PhonePe payment.');
    }

    return {
      mode: 'PHONEPE' as const,
      redirectUrl: payUrl,
      merchantTransactionId,
      amountPaise: order.totalPaise,
    };
  }

  async verifyPhonePePayment(orderId: string, merchantTransactionId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.paymentStatus === PaymentStatus.PAID) {
      return this.getOrderStatus(orderId);
    }

    const payment = await this.prisma.payment.findUnique({
      where: { providerOrderId: merchantTransactionId },
    });
    if (!payment || payment.orderId !== orderId) {
      throw new NotFoundException('Payment transaction not found.');
    }

    const cfg = this.getPhonePeConfig();
    let providerPaymentId = `PHONEPE-${merchantTransactionId}`;

    if (cfg.configured) {
      const path = `/pg/v1/status/${cfg.merchantId}/${merchantTransactionId}`;
      const checksum =
        createHash('sha256').update(path + cfg.saltKey).digest('hex') + '###' + cfg.saltIndex;
      const res = await fetch(`${cfg.baseUrl}${path}`, {
        headers: {
          'Content-Type': 'application/json',
          'X-VERIFY': checksum,
          'X-MERCHANT-ID': cfg.merchantId,
        },
      });
      const data = (await res.json()) as {
        success?: boolean;
        code?: string;
        data?: { transactionId?: string; state?: string };
      };
      if (!res.ok || !data?.success || data.code !== 'PAYMENT_SUCCESS') {
        throw new BadRequestException('PhonePe payment is not completed yet.');
      }
      providerPaymentId = data.data?.transactionId || providerPaymentId;
    }

    await this.prisma.$transaction(async (transaction) => {
      // Atomic conditional guard prevents duplicate payments or double-invoicing
      const updated = await transaction.order.updateMany({
        where: { id: orderId, paymentStatus: { not: PaymentStatus.PAID } },
        data: { paymentStatus: PaymentStatus.PAID },
      });
      if (updated.count === 0) return;

      await transaction.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.PAID, providerPaymentId },
      });
      await transaction.paymentEvent.create({
        data: {
          paymentId: payment.id,
          providerEventId: `phonepe:${merchantTransactionId}`,
          eventType: 'phonepe.payment.success',
          payload: { merchantTransactionId, providerPaymentId, verifiedAt: new Date().toISOString() },
        },
      });
      await this.issueInvoiceInTx(transaction, orderId, 'PHONEPE', PaymentStatus.PAID);
    });

    const completed = await this.getOrderStatus(orderId);
    this.orderEvents.emit({
      type: 'order.updated',
      orderId: completed.id,
      orderNumber: completed.orderNumber,
      channel: completed.channel,
      status: completed.status,
      order: completed,
    });
    const fullOrder = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, table: true, invoice: true, user: { select: { email: true } } },
    });
    if (fullOrder && (fullOrder.channel !== 'ONLINE_DELIVERY' || fullOrder.status === OrderStatus.COMPLETED)) {
      void this.trySendReceiptEmail(fullOrder, 'PHONEPE');
    }
    return completed;
  }

  async handlePhonePeCallback(base64Response?: string) {
    if (!base64Response) return { ok: false };
    try {
      const decoded = JSON.parse(Buffer.from(base64Response, 'base64').toString('utf8')) as {
        code?: string;
        data?: { merchantTransactionId?: string; transactionId?: string };
      };
      const txnId = decoded?.data?.merchantTransactionId;
      if (decoded?.code === 'PAYMENT_SUCCESS' && txnId) {
        const payment = await this.prisma.payment.findUnique({ where: { providerOrderId: txnId } });
        if (payment) {
          await this.verifyPhonePePayment(payment.orderId, txnId);
        }
      }
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }
}
