import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { createE2eApp } from './e2e-app.js';

describe('Application (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createE2eApp();
  });

  it('GET / returns the API health message', async () => {
    await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Library Management System API is running!');
  });

  afterAll(async () => {
    await app?.close();
  });
});
