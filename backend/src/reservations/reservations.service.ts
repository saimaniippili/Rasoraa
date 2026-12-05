import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma, ReservationStatus } from '@prisma/client';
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
  constructor(private readonly prisma: PrismaService) {}

  private async findAvailableTable(
    database: Prisma.TransactionClient | PrismaService,
    startsAt: Date,
    guests: number,
  ) {
    const tables = await database.restaurantTable.findMany({
      where: { isActive: true, capacity: { gte: guests } },
      orderBy: [{ capacity: 'asc' }, { code: 'asc' }],
      select: { id: true, code: true, displayName: true, capacity: true },
    });
    if (tables.length === 0) return null;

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
    return tables.find((table) => !busyIds.has(table.id)) ?? null;
  }

  async checkAvailability(dateValue: string, timeSlot: string, guests: number) {
    const { startsAt } = getReservationDateTime(dateValue, timeSlot);
    const table = await this.findAvailableTable(this.prisma, startsAt, guests);
    return { available: Boolean(table) };
  }

  async create(dto: CreateReservationDto, userId?: string) {
    const { date, startsAt, dateKey } = getReservationDateTime(dto.date, dto.timeSlot);
    return this.prisma.$transaction(async (transaction) => {
      await transaction.$queryRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', dateKey);
      const table = await this.findAvailableTable(transaction, startsAt, dto.guests);
      if (!table) {
        throw new ConflictException('That time is full. Please choose another time or party size.');
      }
      return transaction.reservation.create({
        data: {
          tableId: table.id,
          userId,
          customerName: dto.customerName.trim(),
          customerPhone: dto.customerPhone.trim(),
          customerEmail: dto.customerEmail?.trim(),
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
  }
}

