import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createE2eApp } from './e2e-app.js';

describe('Authentication (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const testPrefix = `e2e-${randomUUID()}`;
  const email = `${testPrefix}@example.com`;
  const password = 'TestPassword123!';

  beforeAll(async () => {
    app = await createE2eApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    try {
      await prisma.user.deleteMany({
        where: {
          email: {
            startsWith: testPrefix,
          },
        },
      });
    } finally {
      await app?.close();
    }
  });

  describe('POST /auth/register', () => {
    it('registers a new patron and returns an access token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          firstName: 'E2E',
          lastName: 'Patron',
          email,
          password,
        })
        .expect(201);

      expect(response.body.user).toMatchObject({
        firstName: 'E2E',
        lastName: 'Patron',
        email,
        role: 'PATRON',
      });

      expect(response.body.user.id).toBeDefined();
      expect(response.body.user.password).toBeUndefined();

      expect(response.body.accessToken).toEqual(expect.any(String));
      expect(response.body.accessToken.length).toBeGreaterThan(0);
    });

    it('stores a hashed password instead of the original password', async () => {
      const user = await prisma.user.findUnique({
        where: { email },
      });

      expect(user).not.toBeNull();
      expect(user!.password).not.toBe(password);
      expect(user!.password).toMatch(/^scrypt:/);
    });

    it('rejects registration with an already registered email', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          firstName: 'Duplicate',
          lastName: 'Patron',
          email,
          password,
        })
        .expect(409);
    });

    it('rejects registration with an invalid email', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          firstName: 'Invalid',
          lastName: 'Patron',
          email: 'not-an-email',
          password,
        })
        .expect(400);
    });

    it('rejects registration with a password shorter than 8 characters', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          firstName: 'Invalid',
          lastName: 'Patron',
          email: `${testPrefix}-short@example.com`,
          password: 'short',
        })
        .expect(400);
    });

    it('rejects registration when required fields are missing', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          firstName: 'Missing',
          email: `${testPrefix}-missing@example.com`,
          password,
        })
        .expect(400);
    });
  });

  describe('POST /auth/login', () => {
    it('logs in with valid credentials', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email,
          password,
        })
        .expect(201);

      expect(response.body.user).toMatchObject({
        email,
        firstName: 'E2E',
        lastName: 'Patron',
        role: 'PATRON',
      });

      expect(response.body.user.password).toBeUndefined();
      expect(response.body.accessToken).toEqual(expect.any(String));
    });

    it('normalizes email to lowercase during login', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: email.toUpperCase(),
          password,
        })
        .expect(201);

      expect(response.body.user.email).toBe(email);
      expect(response.body.accessToken).toEqual(expect.any(String));
    });

    it('rejects an incorrect password', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email,
          password: 'WrongPassword123!',
        })
        .expect(401);
    });

    it('rejects an email that does not exist', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: `${testPrefix}-unknown@example.com`,
          password,
        })
        .expect(401);
    });

    it('rejects login when required credentials are missing', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email,
        })
        .expect(400);
    });
  });
});
