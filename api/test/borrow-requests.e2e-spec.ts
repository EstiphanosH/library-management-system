import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { signToken } from '../src/common/jwt.js';
import { createE2eApp } from './e2e-app.js';

describe('Borrow requests (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let patronToken: string;
  let librarianToken: string;

  let patronId: string;
  let librarianId: string;
  let genreId: string;
  let availableBookId: string;
  let unavailableBookId: string;

  let pendingRequestId: string;
  let rejectedRequestId: string;

  const prefix = `borrow-e2e-${randomUUID()}`;
  const patronEmail = `${prefix}-patron@example.com`;
  const librarianEmail = `${prefix}-librarian@example.com`;

  const dailyFineRate = Number(process.env.FINE_RATE_PER_DAY ?? 5);

  beforeAll(async () => {
    app = await createE2eApp();
    prisma = app.get(PrismaService);

    const patron = await prisma.user.create({
      data: {
        firstName: 'E2E',
        lastName: 'Borrower',
        email: patronEmail,
        password: 'test-only-password-hash',
        role: 'PATRON',
      },
    });

    patronId = patron.id;

    const librarian = await prisma.user.create({
      data: {
        firstName: 'E2E',
        lastName: 'Librarian',
        email: librarianEmail,
        password: 'test-only-password-hash',
        role: 'LIBRARIAN',
      },
    });

    librarianId = librarian.id;

    patronToken = signToken({
      sub: patron.id,
      email: patron.email,
      role: patron.role,
    });

    librarianToken = signToken({
      sub: librarian.id,
      email: librarian.email,
      role: librarian.role,
    });

    const genre = await prisma.genre.create({
      data: {
        name: `${prefix} Genre`,
        slug: `${prefix}-genre`,
      },
    });

    genreId = genre.id;

    const availableBook = await prisma.book.create({
      data: {
        isbn: `${prefix}-available`,
        title: 'E2E Available Book',
        author: 'E2E Author',
        genreId,
        totalCopies: 1,
        availableCopies: 1,
      },
    });

    availableBookId = availableBook.id;

    const unavailableBook = await prisma.book.create({
      data: {
        isbn: `${prefix}-unavailable`,
        title: 'E2E Unavailable Book',
        author: 'E2E Author',
        genreId,
        totalCopies: 1,
        availableCopies: 0,
      },
    });

    unavailableBookId = unavailableBook.id;
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.borrowRequest.deleteMany({
          where: {
            OR: [
              { userId: patronId },
              { userId: librarianId },
              { bookId: availableBookId },
              { bookId: unavailableBookId },
            ],
          },
        });

        await prisma.book.deleteMany({
          where: {
            id: {
              in: [availableBookId, unavailableBookId].filter(Boolean),
            },
          },
        });

        if (genreId) {
          await prisma.genre.delete({
            where: { id: genreId },
          });
        }

        await prisma.user.deleteMany({
          where: {
            id: {
              in: [patronId, librarianId].filter(Boolean),
            },
          },
        });
      }
    } finally {
      if (app) {
        await app.close();
      }
    }
  });

  describe('POST /borrow-requests', () => {
    it('rejects a request without book IDs', async () => {
      await request(app.getHttpServer())
        .post('/borrow-requests')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({})
        .expect(400);
    });

    it('rejects an empty book ID array', async () => {
      await request(app.getHttpServer())
        .post('/borrow-requests')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({ bookIds: [] })
        .expect(400);
    });

    it('rejects duplicate book IDs in one request', async () => {
      await request(app.getHttpServer())
        .post('/borrow-requests')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({
          bookIds: [availableBookId, availableBookId],
        })
        .expect(400);
    });

    it('rejects a request for a nonexistent book', async () => {
      await request(app.getHttpServer())
        .post('/borrow-requests')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({
          bookIds: [randomUUID()],
        })
        .expect(404);
    });

    it('rejects a request for an unavailable book', async () => {
      await request(app.getHttpServer())
        .post('/borrow-requests')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({
          bookIds: [unavailableBookId],
        })
        .expect(409);
    });

    it('creates a pending borrow request', async () => {
      const response = await request(app.getHttpServer())
        .post('/borrow-requests')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({
          bookIds: [availableBookId],
        })
        .expect(201);

      expect(response.body).toHaveLength(1);

      expect(response.body[0]).toMatchObject({
        userId: patronId,
        bookId: availableBookId,
        status: 'PENDING',
      });

      expect(response.body[0].id).toBeDefined();
      expect(response.body[0].dueDate).toBeNull();

      pendingRequestId = response.body[0].id;
    });

    it('prevents a duplicate active request for the same book', async () => {
      await request(app.getHttpServer())
        .post('/borrow-requests')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({
          bookIds: [availableBookId],
        })
        .expect(409);
    });

    it('allows the patron to retrieve their own pending requests', async () => {
      const response = await request(app.getHttpServer())
        .get('/borrow-requests/mine')
        .set('Authorization', `Bearer ${patronToken}`)
        .expect(200);

      expect(response.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: pendingRequestId,
            userId: patronId,
            status: 'PENDING',
          }),
        ]),
      );
    });
  });

  describe('PATCH /borrow-requests/:id/status', () => {
    it('prevents a patron from approving a borrow request', async () => {
      await request(app.getHttpServer())
        .patch(`/borrow-requests/${pendingRequestId}/status`)
        .set('Authorization', `Bearer ${patronToken}`)
        .send({ status: 'APPROVED' })
        .expect(403);
    });

    it('rejects returning a request that has not been approved', async () => {
      await request(app.getHttpServer())
        .patch(`/borrow-requests/${pendingRequestId}/status`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ status: 'RETURNED' })
        .expect(409);
    });

    it('rejects an invalid borrow status', async () => {
      await request(app.getHttpServer())
        .patch(`/borrow-requests/${pendingRequestId}/status`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ status: 'INVALID_STATUS' })
        .expect(400);
    });

    it('rejects a status update when status is missing', async () => {
      await request(app.getHttpServer())
        .patch(`/borrow-requests/${pendingRequestId}/status`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({})
        .expect(400);
    });

    it('rejects an update for a nonexistent borrow request', async () => {
      await request(app.getHttpServer())
        .patch(`/borrow-requests/${randomUUID()}/status`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ status: 'APPROVED' })
        .expect(404);
    });

    it('allows a librarian to approve a pending request', async () => {
      const response = await request(app.getHttpServer())
        .patch(`/borrow-requests/${pendingRequestId}/status`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ status: 'APPROVED' })
        .expect(200);

      expect(response.body).toMatchObject({
        id: pendingRequestId,
        status: 'APPROVED',
        bookId: availableBookId,
      });

      expect(response.body.dueDate).toBeDefined();
      expect(new Date(response.body.dueDate).getTime()).toBeGreaterThan(
        Date.now(),
      );

      const book = await prisma.book.findUnique({
        where: { id: availableBookId },
      });

      expect(book?.availableCopies).toBe(0);
    });

    it('does not decrement copies again when approving an already approved request', async () => {
      await request(app.getHttpServer())
        .patch(`/borrow-requests/${pendingRequestId}/status`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ status: 'APPROVED' })
        .expect(200);

      const book = await prisma.book.findUnique({
        where: { id: availableBookId },
      });

      expect(book?.availableCopies).toBe(0);
    });

    it('calculates and saves a fine when an approved book is returned late', async () => {
      const overdueDueDate = new Date(
        Date.now() - 86_400_001,
      );

      await prisma.borrowRequest.update({
        where: { id: pendingRequestId },
        data: { dueDate: overdueDueDate },
      });

      const response = await request(app.getHttpServer())
        .patch(`/borrow-requests/${pendingRequestId}/status`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ status: 'RETURNED' })
        .expect(200);

      expect(response.body).toMatchObject({
        id: pendingRequestId,
        status: 'RETURNED',
        fineAmount: 2 * dailyFineRate,
      });

      expect(response.body.returnedAt).toBeDefined();

      const [savedRequest, book] = await Promise.all([
        prisma.borrowRequest.findUnique({
          where: { id: pendingRequestId },
        }),
        prisma.book.findUnique({
          where: { id: availableBookId },
        }),
      ]);

      expect(savedRequest?.status).toBe('RETURNED');
      expect(savedRequest?.fineAmount).toBe(2 * dailyFineRate);
      expect(savedRequest?.returnedAt).not.toBeNull();
      expect(book?.availableCopies).toBe(1);
    });

    it('prevents changing a returned request', async () => {
      await request(app.getHttpServer())
        .patch(`/borrow-requests/${pendingRequestId}/status`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ status: 'APPROVED' })
        .expect(409);
    });

    it('allows a librarian to reject a pending request', async () => {
      const createResponse = await request(app.getHttpServer())
        .post('/borrow-requests')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({
          bookIds: [availableBookId],
        })
        .expect(201);

      rejectedRequestId = createResponse.body[0].id;

      const response = await request(app.getHttpServer())
        .patch(`/borrow-requests/${rejectedRequestId}/status`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ status: 'REJECTED' })
        .expect(200);

      expect(response.body).toMatchObject({
        id: rejectedRequestId,
        status: 'REJECTED',
      });

      const book = await prisma.book.findUnique({
        where: { id: availableBookId },
      });

      expect(book?.availableCopies).toBe(1);
    });

    it('prevents changing a rejected request', async () => {
      await request(app.getHttpServer())
        .patch(`/borrow-requests/${rejectedRequestId}/status`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ status: 'APPROVED' })
        .expect(409);
    });
  });
});
