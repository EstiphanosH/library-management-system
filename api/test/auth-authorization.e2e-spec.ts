
import { randomUUID, createHmac } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { signToken } from '../src/common/jwt.js';
import { createE2eApp } from './e2e-app.js';

describe('Authorization (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let patronToken: string;
  let librarianToken: string;

  const prefix = `authz-${randomUUID()}`;
  const patronEmail = `${prefix}-patron@example.com`;
  const librarianEmail = `${prefix}-librarian@example.com`;

  function createExpiredToken(): string {
    const encode = (value: unknown) =>
      Buffer.from(JSON.stringify(value)).toString('base64url');

    const now = Math.floor(Date.now() / 1000);

    const header = encode({ alg: 'HS256', typ: 'JWT' });
    const payload = encode({
      sub: randomUUID(),
      email: 'expired@example.com',
      role: 'PATRON',
      iat: now - 7200,
      exp: now - 3600,
    });

    const unsigned = `${header}.${payload}`;

    const signature = createHmac(
      'sha256',
      process.env.JWT_SECRET!,
    )
      .update(unsigned)
      .digest('base64url');

    return `${unsigned}.${signature}`;
  }

  beforeAll(async () => {
    app = await createE2eApp();
    prisma = app.get(PrismaService);

    const patron = await prisma.user.create({
      data: {
        firstName: 'E2E',
        lastName: 'Patron',
        email: patronEmail,
        password: 'test-only-password-hash',
        role: 'PATRON',
      },
    });

    const librarian = await prisma.user.create({
      data: {
        firstName: 'E2E',
        lastName: 'Librarian',
        email: librarianEmail,
        password: 'test-only-password-hash',
        role: 'LIBRARIAN',
      },
    });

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
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.user.deleteMany({
          where: {
            email: {
              startsWith: prefix,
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

  describe('Authentication guard', () => {
    it('rejects requests without a Bearer token', async () => {
      await request(app.getHttpServer())
        .get('/borrow-requests/mine')
        .expect(401);
    });

    it('rejects an invalid token', async () => {
      await request(app.getHttpServer())
        .get('/borrow-requests/mine')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    it('rejects an expired token', async () => {
      await request(app.getHttpServer())
        .get('/borrow-requests/mine')
        .set('Authorization', `Bearer ${createExpiredToken()}`)
        .expect(401);
    });

    it('allows an authenticated patron to access their borrow requests', async () => {
      const response = await request(app.getHttpServer())
        .get('/borrow-requests/mine')
        .set('Authorization', `Bearer ${patronToken}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });

    it('allows an authenticated patron to access their bookings', async () => {
      const response = await request(app.getHttpServer())
        .get('/bookings/mine')
        .set('Authorization', `Bearer ${patronToken}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('Librarian authorization', () => {
    it('rejects unauthenticated access to admin endpoints', async () => {
      await request(app.getHttpServer())
        .get('/admin/borrow-requests')
        .expect(401);
    });

    it('rejects patron access to admin endpoints', async () => {
      await request(app.getHttpServer())
        .get('/admin/borrow-requests')
        .set('Authorization', `Bearer ${patronToken}`)
        .expect(403);
    });

    it('allows librarian access to all borrow requests', async () => {
      const response = await request(app.getHttpServer())
        .get('/admin/borrow-requests')
        .set('Authorization', `Bearer ${librarianToken}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);

      for (const item of response.body) {
        expect(item).toEqual(
          expect.objectContaining({
            id: expect.any(String),
            userId: expect.any(String),
            bookId: expect.any(String),
            status: expect.any(String),
            book: expect.any(Object),
            user: expect.objectContaining({
              id: expect.any(String),
              email: expect.any(String),
            }),
          }),
        );
      }
    });

    it('allows librarian access to all bookings', async () => {
      const response = await request(app.getHttpServer())
        .get('/admin/bookings')
        .set('Authorization', `Bearer ${librarianToken}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('Public endpoints', () => {
    it('allows unauthenticated access to active spaces', async () => {
      await request(app.getHttpServer())
        .get('/spaces')
        .expect(200);
    });
  });
});
