
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { signToken } from '../src/common/jwt.js';
import { createE2eApp } from './e2e-app.js';

interface BookingInput {
  spaceId: string;
  date: string;
  startTime: string;
  endTime: string;
  purpose?: string;
}

describe('Bookings (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let userId: string;
  let patronToken: string;
  let spaceId: string;

  const prefix = `booking-e2e-${randomUUID()}`;
  const userEmail = `${prefix}@example.com`;

  const today = () => new Date().toISOString().slice(0, 10);

  const yesterday = () => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - 1);
    return date.toISOString().slice(0, 10);
  };

  function bookingRequest(overrides: Partial<BookingInput> = {}) {
    return request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        spaceId,
        date: today(),
        startTime: '09:00',
        endTime: '10:00',
        ...overrides,
      });
  }

  beforeAll(async () => {
    app = await createE2eApp();
    prisma = app.get(PrismaService);

    const user = await prisma.user.create({
      data: {
        firstName: 'E2E',
        lastName: 'Booking Patron',
        email: userEmail,
        password: 'test-only-password-hash',
        role: 'PATRON',
      },
    });

    userId = user.id;

    patronToken = signToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  });

  beforeEach(async () => {
    const space = await prisma.space.create({
      data: {
        name: `${prefix}-${randomUUID()}`,
        description: 'E2E test space',
        capacity: 10,
        location: 'E2E test location',
        isActive: true,
      },
    });

    spaceId = space.id;
  });

  afterEach(async () => {
    if (spaceId) {
      await prisma.booking.deleteMany({
        where: { spaceId },
      });

      await prisma.space.deleteMany({
        where: { id: spaceId },
      });
    }
  });

  afterAll(async () => {
    try {
      if (prisma && userId) {
        await prisma.user.deleteMany({
          where: { id: userId },
        });
      }
    } finally {
      if (app) {
        await app.close();
      }
    }
  });

  describe('Public spaces endpoint', () => {
    it('allows unauthenticated access to active spaces', async () => {
      const response = await request(app.getHttpServer())
        .get('/spaces')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);

      expect(response.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: spaceId,
            isActive: true,
          }),
        ]),
      );
    });

    it('does not return inactive spaces', async () => {
      await prisma.space.update({
        where: { id: spaceId },
        data: { isActive: false },
      });

      const response = await request(app.getHttpServer())
        .get('/spaces')
        .expect(200);

      expect(
        response.body.some(
          (space: { id: string }) => space.id === spaceId,
        ),
      ).toBe(false);
    });
  });

  describe('Booking authentication', () => {
    it('rejects booking creation without authentication', async () => {
      await request(app.getHttpServer())
        .post('/bookings')
        .send({
          spaceId,
          date: today(),
          startTime: '09:00',
          endTime: '10:00',
        })
        .expect(401);
    });

    it('rejects booking history access without authentication', async () => {
      await request(app.getHttpServer())
        .get('/bookings/mine')
        .expect(401);
    });
  });

  describe('Booking validation', () => {
    it('rejects a request without a space ID', async () => {
      await bookingRequest({ spaceId: '' }).expect(400);
    });

    it('rejects an invalid date format', async () => {
      await bookingRequest({ date: '06-12-2026' }).expect(400);
    });

    it('rejects an impossible calendar date', async () => {
      await bookingRequest({ date: '2026-02-30' }).expect(400);
    });

    it('rejects a booking date in the past', async () => {
      await bookingRequest({ date: yesterday() }).expect(400);
    });

    it('rejects an invalid start time', async () => {
      await bookingRequest({ startTime: '9:00' }).expect(400);
    });

    it('rejects an invalid end time', async () => {
      await bookingRequest({ endTime: '25:00' }).expect(400);
    });

    it('rejects a start time equal to the end time', async () => {
      await bookingRequest({
        startTime: '10:00',
        endTime: '10:00',
      }).expect(400);
    });

    it('rejects a start time later than the end time', async () => {
      await bookingRequest({
        startTime: '11:00',
        endTime: '10:00',
      }).expect(400);
    });

    it('rejects a booking for a nonexistent space', async () => {
      await bookingRequest({
        spaceId: randomUUID(),
      }).expect(404);
    });

    it('rejects a booking for an inactive space', async () => {
      await prisma.space.update({
        where: { id: spaceId },
        data: { isActive: false },
      });

      await bookingRequest().expect(404);
    });
  });

  describe('Booking creation', () => {
    it('creates a booking with valid details', async () => {
      const response = await bookingRequest().expect(201);

      expect(response.body).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          userId,
          spaceId,
          startTime: '09:00',
          endTime: '10:00',
          status: 'PENDING',
          space: expect.objectContaining({
            id: spaceId,
          }),
        }),
      );

      expect(response.body.date.slice(0, 10)).toBe(today());
    });

    it('trims the booking purpose before saving', async () => {
      const response = await bookingRequest({
        purpose: '  Study group meeting  ',
      }).expect(201);

      expect(response.body.purpose).toBe('Study group meeting');
    });

    it('stores an empty purpose as null', async () => {
      const response = await bookingRequest({
        purpose: '   ',
      }).expect(201);

      expect(response.body.purpose).toBeNull();
    });
  });

  describe('Booking conflict detection', () => {
    it('rejects an overlapping booking for the same space and date', async () => {
      await bookingRequest({
        startTime: '09:00',
        endTime: '10:00',
      }).expect(201);

      await bookingRequest({
        startTime: '09:30',
        endTime: '10:30',
      }).expect(409);
    });

    it('rejects a booking that starts during an existing booking', async () => {
      await bookingRequest({
        startTime: '09:00',
        endTime: '11:00',
      }).expect(201);

      await bookingRequest({
        startTime: '10:00',
        endTime: '12:00',
      }).expect(409);
    });

    it('rejects a booking that contains an existing booking', async () => {
      await bookingRequest({
        startTime: '10:00',
        endTime: '11:00',
      }).expect(201);

      await bookingRequest({
        startTime: '09:00',
        endTime: '12:00',
      }).expect(409);
    });

    it('allows adjacent bookings without overlapping', async () => {
      await bookingRequest({
        startTime: '09:00',
        endTime: '10:00',
      }).expect(201);

      await bookingRequest({
        startTime: '10:00',
        endTime: '11:00',
      }).expect(201);
    });

    it('allows bookings for different dates', async () => {
      await bookingRequest({
        startTime: '09:00',
        endTime: '10:00',
      }).expect(201);

      const tomorrow = new Date();
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

      await bookingRequest({
        date: tomorrow.toISOString().slice(0, 10),
        startTime: '09:00',
        endTime: '10:00',
      }).expect(201);
    });
  });

  describe('Concurrent booking requests', () => {
    it('does not allow two simultaneous overlapping bookings', async () => {
      const results = await Promise.all([
        bookingRequest({
          startTime: '14:00',
          endTime: '15:00',
        }),
        bookingRequest({
          startTime: '14:00',
          endTime: '15:00',
        }),
      ]);

      const statuses = results
        .map((result) => result.status)
        .sort((a, b) => a - b);

      expect(statuses).toEqual([201, 409]);

      const bookings = await prisma.booking.findMany({
        where: {
          spaceId,
          date: new Date(`${today()}T00:00:00.000Z`),
        },
      });

      expect(bookings).toHaveLength(1);
    });
  });

  describe('Patron booking history', () => {
    it('allows a patron to retrieve their own bookings', async () => {
      await bookingRequest({
        purpose: 'Personal study',
      }).expect(201);

      const response = await request(app.getHttpServer())
        .get('/bookings/mine')
        .set('Authorization', `Bearer ${patronToken}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);

      expect(response.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            userId,
            spaceId,
            purpose: 'Personal study',
            space: expect.objectContaining({
              id: spaceId,
            }),
          }),
        ]),
      );
    });
  });
});
