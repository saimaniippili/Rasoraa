import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { Prisma, ReservationStatus } from '@prisma/client';
import { EmailService } from '../notifications/email.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateReservationDto } from './create-reservation.dto.js';

const BLOCKING_STATUSES: ReservationStatus[] = [
  ReservationStatus.REQUESTED,
  ReservationStatus.CONFIRMED,
  ReservationStatus.SEATED,
];

function getReservationDateTime(dateValue: string, timeSlot: string) {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateValue);
  const timeMatch = /^(\d{1,2}):(\d{2})\s?(AM|PM)$/i.exec(timeSlot.trim());
  if (!dateMatch || !timeMatch) throw new ConflictException('Choose a valid booking date and time.');

  const [, yearText, monthText, dayText] = dateMatch;
  const [, hourText, minuteText, periodText] = timeMatch;
  let hour = Number(hourText) % 12;
  if (periodText.toUpperCase() === 'PM') hour += 12;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const startsAt = new Date(Date.UTC(year, month - 1, day, hour, Number(minuteText)) - 330 * 60 * 1000);
  const date = new Date(Date.UTC(year, month - 1, day));
  return { date, startsAt, dateKey: yearText + '-' + monthText + '-' + dayText };
}

@Injectable()
export class ReservationsService {
  private readonly logger = new Logger(ReservationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  private async getTablesWithStatus(
    database: Prisma.TransactionClient | PrismaService,
    startsAt: Date,
    guests: number,
  ) {
    const tables = await database.restaurantTable.findMany({
      where: { isActive: true, capacity: { gte: guests } },
      orderBy: [{ code: 'asc' }],
      select: { id: true, code: true, displayName: true, capacity: true },
    });
    if (tables.length === 0) return [];

    const busy = await database.reservation.findMany({
      where: {
        tableId: { in: tables.map((table) => table.id) },
        status: { in: BLOCKING_STATUSES },
        startsAt: {
          gte: new Date(startsAt.getTime() - 2 * 60 * 60 * 1000),
          lte: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000),
        },
      },
      select: { tableId: true },
    });
    const busyIds = new Set(busy.map((reservation) => reservation.tableId));
    return tables.map((table) => ({ ...table, isBooked: busyIds.has(table.id) }));
  }

  private async findAvailableTable(
    database: Prisma.TransactionClient | PrismaService,
    startsAt: Date,
    guests: number,
    preferredCode?: string,
  ) {
    const tables = await this.getTablesWithStatus(database, startsAt, guests);
    if (preferredCode) {
      const requested = tables.find(
        (t) => t.code.toUpperCase() === preferredCode.trim().toUpperCase(),
      );
      if (!requested) {
        throw new ConflictException(`Table ${preferredCode} is not available for ${guests} guests.`);
      }
      if (requested.isBooked) {
        throw new ConflictException(`Table ${requested.code} is already booked for that time.`);
      }
      return requested;
    }
    return tables.find((table) => !table.isBooked) ?? null;
  }

  async checkAvailability(dateValue: string, timeSlot: string, guests: number) {
    const { startsAt } = getReservationDateTime(dateValue, timeSlot);
    const tables = await this.getTablesWithStatus(this.prisma, startsAt, guests);
    return {
      available: tables.some((t) => !t.isBooked),
      tables,
    };
  }

  async create(dto: CreateReservationDto, userId?: string) {
    const { date, startsAt, dateKey } = getReservationDateTime(dto.date, dto.timeSlot);
    let recipientEmail = dto.customerEmail?.trim() || undefined;
    if (!recipientEmail && userId) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      recipientEmail = user?.email?.trim() || undefined;
    }

    const reservation = await this.prisma.$transaction(async (transaction) => {
      await transaction.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', dateKey);
      const table = await this.findAvailableTable(transaction, startsAt, dto.guests, dto.tableCode);
      if (!table) {
        throw new ConflictException('That time is full. Please choose another time or party size.');
      }
      return transaction.reservation.create({
        data: {
          tableId: table.id,
          userId,
          customerName: dto.customerName.trim(),
          customerPhone: dto.customerPhone.trim(),
          customerEmail: recipientEmail,
          date,
          startsAt,
          timeSlot: dto.timeSlot.trim(),
          guests: dto.guests,
          occasion: dto.occasion?.trim(),
          specialRequests: dto.specialRequests?.trim(),
          status: ReservationStatus.REQUESTED,
        },
        include: { table: { select: { code: true, displayName: true } } },
      });
    });

    if (recipientEmail) {
      this.emailService
        .sendReservationConfirmationEmail({
          toEmail: recipientEmail,
          customerName: reservation.customerName,
          date: dateKey,
          timeSlot: reservation.timeSlot,
          guests: reservation.guests,
          tableCode: reservation.table?.code,
          specialRequests: reservation.specialRequests,
          status: reservation.status,
        })
        .catch((err) => {
          this.logger.warn(`Failed to send reservation confirmation email: ${err instanceof Error ? err.message : String(err)}`);
        });
    }

    return reservation;
  }
}

