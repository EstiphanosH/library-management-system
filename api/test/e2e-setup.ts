import { config } from 'dotenv';

const result = config({ path: '.env.test', override: true });

if (result.error) {
  throw new Error(`Failed to load .env.test: ${result.error.message}`);
}

const databaseUrl = process.env.DATABASE_URL;
const jwtSecret = process.env.JWT_SECRET;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is missing from .env.test');
}

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must contain at least 32 characters');
}

const expectedHost =
  'ep-small-heart-be0z67d6-pooler.c-9.us-east-2.aws.neon.tech';

const actualHost = new URL(databaseUrl).hostname;

if (actualHost !== expectedHost) {
  throw new Error(
    `E2E tests blocked: unexpected database host ${actualHost}`,
  );
}

console.log('E2E environment loaded successfully.');
console.log(`Test database host: ${actualHost}`);
