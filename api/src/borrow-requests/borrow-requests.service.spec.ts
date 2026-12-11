
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BorrowStatus } from '@prisma/client';

import { BorrowRequestsService } from './borrow-requests.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('BorrowRequestsService', () => {
  let service: BorrowRequestsService;

  // Simulated Prisma transaction client.
  const mockTransaction = {
    book: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    borrowRequest: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  };

  // Simulated PrismaService.
  // The transaction callback receives our mock transaction client.
    const mockPrisma = {
    borrowRequest: {
      findMany: vi.fn(),
    },
    $transaction: vi.fn(
      async (callback: (tx: typeof mockTransaction) => Promise<unknown>) =>
        callback(mockTransaction),
    ),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BorrowRequestsService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile();

    service = module.get<BorrowRequestsService>(BorrowRequestsService);
  });

  // --------------------------------------------------
  // CREATE BORROW REQUEST TESTS
  // --------------------------------------------------

  describe('create', () => {
    it('rejects an empty book ID array', async () => {
      await expect(service.create('user-1', [])).rejects.toBeInstanceOf(
        BadRequestException,
      );

      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects duplicate book IDs', async () => {
      await expect(
        service.create('user-1', ['book-1', 'book-1']),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects when one or more books do not exist', async () => {
      mockTransaction.book.findMany.mockResolvedValue([]);

      await expect(
        service.create('user-1', ['book-1']),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects an existing active borrow request', async () => {
      mockTransaction.book.findMany.mockResolvedValue([
        { id: 'book-1', title: 'Clean Code', availableCopies: 5 },
      ]);

      mockTransaction.borrowRequest.findMany.mockResolvedValue([
        { id: 'request-1', bookId: 'book-1' },
      ]);

      await expect(
        service.create('user-1', ['book-1']),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects a book with no available copies', async () => {
      mockTransaction.book.findMany.mockResolvedValue([
        { id: 'book-1', title: 'Clean Code', availableCopies: 0 },
      ]);

      mockTransaction.borrowRequest.findMany.mockResolvedValue([]);

      await expect(
        service.create('user-1', ['book-1']),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('creates a borrowing request for an available book', async () => {
      const book = {
        id: 'book-1',
        title: 'Clean Code',
        availableCopies: 5,
      };

      const createdRequest = {
        id: 'request-1',
        userId: 'user-1',
        bookId: 'book-1',
        status: BorrowStatus.PENDING,
        book,
      };

      mockTransaction.book.findMany.mockResolvedValue([book]);
      mockTransaction.borrowRequest.findMany.mockResolvedValue([]);
      mockTransaction.borrowRequest.create.mockResolvedValue(createdRequest);

      const result = await service.create('user-1', ['book-1']);

      expect(result).toEqual([createdRequest]);

      expect(mockTransaction.borrowRequest.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-1',
          bookId: 'book-1',
        },
        include: {
          book: true,
        },
      });
    });
  });

  // --------------------------------------------------
  // QUERY BORROW REQUEST TESTS
  // --------------------------------------------------

  describe('findMine', () => {
    it('returns borrow requests belonging to the specified user', async () => {
      const requests = [
        {
          id: 'request-1',
          userId: 'user-1',
          bookId: 'book-1',
          status: BorrowStatus.PENDING,
        },
      ];

      mockTransaction.borrowRequest.findMany.mockResolvedValue(requests);

      // findMine uses PrismaService directly, not the transaction client.
      // Add the direct Prisma mock before calling the service.
      mockPrisma.borrowRequest.findMany.mockResolvedValue(requests);

      const result = await service.findMine('user-1');

      expect(result).toEqual(requests);
      expect(mockPrisma.borrowRequest.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
        include: { book: true },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('findAll', () => {
    it('returns all borrow requests with book and selected user information', async () => {
      const requests = [
        {
          id: 'request-1',
          userId: 'user-1',
          bookId: 'book-1',
          status: BorrowStatus.PENDING,
          book: { id: 'book-1', title: 'Clean Code' },
          user: {
            id: 'user-1',
            firstName: 'John',
            lastName: 'Doe',
            email: 'john@example.com',
          },
        },
      ];

      mockPrisma.borrowRequest.findMany.mockResolvedValue(requests);

      const result = await service.findAll();

      expect(result).toEqual(requests);
      expect(mockPrisma.borrowRequest.findMany).toHaveBeenCalledWith({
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
    });
  });


  // --------------------------------------------------
  // UPDATE BORROW REQUEST STATUS TESTS
  // --------------------------------------------------

  describe('updateStatus', () => {
    const pendingRequest = {
      id: 'request-1',
      userId: 'user-1',
      bookId: 'book-1',
      status: BorrowStatus.PENDING,
      dueDate: null,
      book: {
        id: 'book-1',
        title: 'Clean Code',
        availableCopies: 5,
      },
    };

    it('rejects an invalid status', async () => {
      await expect(
        service.updateStatus('request-1', 'INVALID' as BorrowStatus),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects when the borrowing request does not exist', async () => {
      mockTransaction.borrowRequest.findUnique.mockResolvedValue(null);

      await expect(
        service.updateStatus('missing-request', BorrowStatus.APPROVED),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('approves a pending request and decrements available copies', async () => {
      mockTransaction.borrowRequest.findUnique.mockResolvedValue(
        pendingRequest,
      );

      mockTransaction.book.updateMany.mockResolvedValue({ count: 1 });

      const approvedRequest = {
        ...pendingRequest,
        status: BorrowStatus.APPROVED,
        dueDate: expect.any(Date),
      };

      mockTransaction.borrowRequest.update.mockResolvedValue(
        approvedRequest,
      );

      const result = await service.updateStatus(
        'request-1',
        BorrowStatus.APPROVED,
      );

      expect(mockTransaction.book.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'book-1',
          availableCopies: { gt: 0 },
        },
        data: {
          availableCopies: { decrement: 1 },
        },
      });

      expect(mockTransaction.borrowRequest.update).toHaveBeenCalledWith({
        where: { id: 'request-1' },
        data: {
          status: BorrowStatus.APPROVED,
          dueDate: expect.any(Date),
        },
        include: { book: true },
      });

      expect(result).toEqual(approvedRequest);
    });

    it('rejects approval when no copies remain available', async () => {
      mockTransaction.borrowRequest.findUnique.mockResolvedValue(
        pendingRequest,
      );

      mockTransaction.book.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.updateStatus('request-1', BorrowStatus.APPROVED),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(mockTransaction.borrowRequest.update).not.toHaveBeenCalled();
    });

    it('rejects returning a request that has not been approved', async () => {
      mockTransaction.borrowRequest.findUnique.mockResolvedValue(
        pendingRequest,
      );

      await expect(
        service.updateStatus('request-1', BorrowStatus.RETURNED),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(mockTransaction.book.update).not.toHaveBeenCalled();
      expect(mockTransaction.borrowRequest.update).not.toHaveBeenCalled();
    });

    it('rejects a pending borrow request successfully', async () => {
      mockTransaction.borrowRequest.findUnique.mockResolvedValue(
        pendingRequest,
      );

      const rejectedRequest = {
        ...pendingRequest,
        status: BorrowStatus.REJECTED,
      };

      mockTransaction.borrowRequest.update.mockResolvedValue(
        rejectedRequest,
      );

      const result = await service.updateStatus(
        'request-1',
        BorrowStatus.REJECTED,
      );

      expect(mockTransaction.borrowRequest.update).toHaveBeenCalledWith({
        where: { id: 'request-1' },
        data: { status: BorrowStatus.REJECTED },
        include: { book: true },
      });

      expect(result).toEqual(rejectedRequest);
    });


    it('rejects an unsupported status transition', async () => {
      const approvedRequest = {
        ...pendingRequest,
        status: BorrowStatus.APPROVED,
      };

      mockTransaction.borrowRequest.findUnique.mockResolvedValue(
        approvedRequest,
      );

      await expect(
        service.updateStatus('request-1', BorrowStatus.REJECTED),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(mockTransaction.borrowRequest.update).not.toHaveBeenCalled();
    });


    it('returns an approved book and restores available copies', async () => {
        const dueDate = new Date(Date.now() + 86_400_000);

        const approvedRequest = {
          ...pendingRequest,
          status: BorrowStatus.APPROVED,
          dueDate,
        };

        mockTransaction.borrowRequest.findUnique.mockResolvedValue(
          approvedRequest,
        );

        mockTransaction.book.update.mockResolvedValue({
          id: 'book-1',
          availableCopies: 6,
        });

        const returnedRequest = {
          ...approvedRequest,
          status: BorrowStatus.RETURNED,
          returnedAt: expect.any(Date),
          fineAmount: 0,
        };

        mockTransaction.borrowRequest.update.mockResolvedValue(
          returnedRequest,
        );

        const result = await service.updateStatus(
          'request-1',
          BorrowStatus.RETURNED,
        );

        expect(mockTransaction.book.update).toHaveBeenCalledWith({
          where: { id: 'book-1' },
          data: {
            availableCopies: { increment: 1 },
          },
        });

        expect(mockTransaction.borrowRequest.update).toHaveBeenCalledWith({
          where: { id: 'request-1' },
          data: {
            status: BorrowStatus.RETURNED,
            returnedAt: expect.any(Date),
            fineAmount: 0,
          },
          include: { book: true },
        });

        expect(result).toEqual(returnedRequest);
      });

  it('returns an approved book with no due date and saves zero fine', async () => {
    const approvedRequest = {
      ...pendingRequest,
      status: BorrowStatus.APPROVED,
      dueDate: null,
    };

    mockTransaction.borrowRequest.findUnique.mockResolvedValue(
      approvedRequest,
    );

    mockTransaction.book.update.mockResolvedValue({
      id: 'book-1',
      availableCopies: 6,
    });

    mockTransaction.borrowRequest.update.mockImplementation(
      async ({ data }) => ({
        ...approvedRequest,
        ...data,
      }),
    );

    const result = await service.updateStatus(
      'request-1',
      BorrowStatus.RETURNED,
    );

    expect(mockTransaction.borrowRequest.update).toHaveBeenCalledWith({
      where: { id: 'request-1' },
      data: {
        status: BorrowStatus.RETURNED,
        returnedAt: expect.any(Date),
        fineAmount: 0,
      },
      include: { book: true },
    });

    expect(result.fineAmount).toBe(0);
    expect(result.status).toBe(BorrowStatus.RETURNED);
  });


    it('rejects changing a completed returned request', async () => {
      mockTransaction.borrowRequest.findUnique.mockResolvedValue({
        ...pendingRequest,
        status: BorrowStatus.RETURNED,
      });

      await expect(
        service.updateStatus('request-1', BorrowStatus.APPROVED),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(mockTransaction.borrowRequest.update).not.toHaveBeenCalled();
    });

    it('returns the existing request when the status is unchanged', async () => {
      const alreadyApproved = {
        ...pendingRequest,
        status: BorrowStatus.APPROVED,
      };

      mockTransaction.borrowRequest.findUnique.mockResolvedValue(
        alreadyApproved,
      );

      const result = await service.updateStatus(
        'request-1',
        BorrowStatus.APPROVED,
      );

      expect(result).toEqual(alreadyApproved);
      expect(mockTransaction.book.updateMany).not.toHaveBeenCalled();
      expect(mockTransaction.borrowRequest.update).not.toHaveBeenCalled();
    });

    it('calculates and saves a fine when an approved book is returned late', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T12:00:00.000Z'));

    try {
        const dueDate = new Date('2026-12-03T12:00:00.000Z');

        const approvedRequest = {
        ...pendingRequest,
        status: BorrowStatus.APPROVED,
        dueDate,
        };

        mockTransaction.borrowRequest.findUnique.mockResolvedValue(
        approvedRequest,
        );

        mockTransaction.book.update.mockResolvedValue({
        id: 'book-1',
        availableCopies: 6,
        });

        mockTransaction.borrowRequest.update.mockImplementation(
        async ({ data }) => ({
            ...approvedRequest,
            ...data,
        }),
        );

        const result = await service.updateStatus(
        'request-1',
        BorrowStatus.RETURNED,
        );

        expect(mockTransaction.book.update).toHaveBeenCalledWith({
        where: { id: 'book-1' },
        data: {
            availableCopies: { increment: 1 },
        },
        });

        expect(mockTransaction.borrowRequest.update).toHaveBeenCalledWith({
        where: { id: 'request-1' },
        data: {
            status: BorrowStatus.RETURNED,
            returnedAt: new Date('2026-12-06T12:00:00.000Z'),
            fineAmount: 15,
        },
        include: { book: true },
        });

        expect(result.fineAmount).toBe(15);
        expect(result.status).toBe(BorrowStatus.RETURNED);
    } finally {
        vi.useRealTimers();
    }
    });  

  });
});
