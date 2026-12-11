import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BorrowStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { calculateFine } from './fine-calculator.js';
import { getBorrowRequestConfig } from './borrow-request-config.js';

const {
  dailyFineRate: DAILY_FINE_RATE,
  loanPeriodDays: LOAN_PERIOD_DAYS,
} = getBorrowRequestConfig();

@Injectable()
export class BorrowRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, bookIds: string[]) {
    if (
      !Array.isArray(bookIds) ||
      bookIds.length === 0 ||
      bookIds.some((id) => typeof id !== 'string') ||
      new Set(bookIds).size !== bookIds.length
    ) {
      throw new BadRequestException(
        'bookIds must be a non-empty array of unique book IDs',
      );
    }

    return this.prisma.$transaction(
      async (tx) => {
        const books = await tx.book.findMany({
          where: { id: { in: bookIds } },
        });

        if (books.length !== bookIds.length) {
          throw new NotFoundException('One or more books do not exist');
        }

        const active = await tx.borrowRequest.findMany({
          where: {
            userId,
            bookId: { in: bookIds },
            status: {
              in: [BorrowStatus.PENDING, BorrowStatus.APPROVED],
            },
          },
        });

        if (active.length) {
          throw new ConflictException(
            'An active borrow request already exists for one or more selected books',
          );
        }

        const unavailable = books.filter(
          (book) => book.availableCopies < 1,
        );

        if (unavailable.length) {
          throw new ConflictException(
            `Unavailable books: ${unavailable.map((book) => book.title).join(', ')}`,
          );
        }

        const requests = [];

        for (const bookId of bookIds) {
          requests.push(
            await tx.borrowRequest.create({
              data: { userId, bookId },
              include: { book: true },
            }),
          );
        }

        return requests;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10000,
        timeout: 15000,
      },
    );
  }

  findMine(userId: string) {
    return this.prisma.borrowRequest.findMany({
      where: { userId },
      include: { book: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  findAll() {
    return this.prisma.borrowRequest.findMany({
      include: {
        book: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateStatus(id: string, status: BorrowStatus) {
    if (!Object.values(BorrowStatus).includes(status)) {
      throw new BadRequestException('Invalid borrow status');
    }

    return this.prisma.$transaction(
      async (tx) => {
        const request = await tx.borrowRequest.findUnique({
          where: { id },
          include: { book: true },
        });

        if (!request) {
          throw new NotFoundException('Borrow request not found');
        }

        if (request.status === status) {
          return request;
        }

        if (
          request.status === BorrowStatus.RETURNED ||
          request.status === BorrowStatus.REJECTED
        ) {
          throw new ConflictException(
            'A completed request cannot be changed',
          );
        }

        if (status === BorrowStatus.APPROVED) {
          const updated = await tx.book.updateMany({
            where: {
              id: request.bookId,
              availableCopies: { gt: 0 },
            },
            data: {
              availableCopies: { decrement: 1 },
            },
          });

          if (updated.count !== 1) {
            throw new ConflictException(
              'No copies are currently available',
            );
          }

          return tx.borrowRequest.update({
            where: { id },
            data: {
              status,
              dueDate: new Date(
                Date.now() + LOAN_PERIOD_DAYS * 86_400_000,
              ),
            },
            include: { book: true },
          });
        }

        if (status === BorrowStatus.RETURNED) {
          if (request.status !== BorrowStatus.APPROVED) {
            throw new ConflictException(
              'Only approved requests can be returned',
            );
          }

          const returnedAt = new Date();

          const fineAmount = request.dueDate
            ? calculateFine(
                request.dueDate,
                returnedAt,
                DAILY_FINE_RATE,
              )
            : 0;

          await tx.book.update({
            where: { id: request.bookId },
            data: {
              availableCopies: { increment: 1 },
            },
          });

          return tx.borrowRequest.update({
            where: { id },
            data: {
              status,
              returnedAt,
              fineAmount,
            },
            include: { book: true },
          });
        }

        if (
          status === BorrowStatus.REJECTED &&
          request.status === BorrowStatus.PENDING
        ) {
          return tx.borrowRequest.update({
            where: { id },
            data: { status },
            include: { book: true },
          });
        }

        throw new BadRequestException('Unsupported status transition');
      },
      {
        maxWait: 10000,
        timeout: 15000,
      },
    );
  }
}
