import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { BookingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateBookingDto } from './dto/create-booking.dto.js';
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}
  async create(userId: string, dto: CreateBookingDto) {
    if (!dto?.spaceId || !/^\d{4}-\d{2}-\d{2}$/.test(dto.date ?? '') || !TIME_PATTERN.test(dto.startTime ?? '') || !TIME_PATTERN.test(dto.endTime ?? '') || dto.startTime >= dto.endTime)
      throw new BadRequestException('Provide a space, valid date, and valid start/end times where startTime is before endTime');
    const date = new Date(`${dto.date}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dto.date) throw new BadRequestException('Invalid booking date');
    if (date.getTime() < new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z').getTime()) throw new BadRequestException('Booking date cannot be in the past');
    return this.prisma.$transaction(async (tx) => {
      const space = await tx.space.findUnique({ where: { id: dto.spaceId } });
      if (!space || !space.isActive) throw new NotFoundException('Space not found or inactive');
      const conflict = await tx.booking.findFirst({ where: { spaceId: dto.spaceId, date, status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] }, startTime: { lt: dto.endTime }, endTime: { gt: dto.startTime } } });
      if (conflict) throw new ConflictException('The selected space is already booked during that time');
      return tx.booking.create({ data: { userId, spaceId: dto.spaceId, date, startTime: dto.startTime, endTime: dto.endTime, purpose: dto.purpose?.trim() || null }, include: { space: true } });
        }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 10000,
      timeout: 15000,
    });
  }
  listSpaces() { return this.prisma.space.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }); }
  findMine(userId: string) { return this.prisma.booking.findMany({ where: { userId }, include: { space: true }, orderBy: [{ date: 'desc' }, { startTime: 'asc' }] }); }
  findAll() { return this.prisma.booking.findMany({ include: { space: true, user: { select: { id: true, firstName: true, lastName: true, email: true } } }, orderBy: [{ date: 'desc' }, { startTime: 'asc' }] }); }
}
