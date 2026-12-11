
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { signToken, verifyToken } from './jwt.js';

describe('JWT utilities', () => {
  const originalSecret = process.env.JWT_SECRET;

  beforeEach(() => {
    process.env.JWT_SECRET =
      'test-jwt-secret-that-is-at-least-32-characters-long';
  });

  afterEach(() => {
    vi.useRealTimers();

    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  const payload = {
    sub: 'user-1',
    email: 'john@example.com',
    role: 'PATRON' as const,
  };

  it('signs and verifies a valid JWT', () => {
    const token = signToken(payload);
    const decoded = verifyToken(token);

    expect(decoded.sub).toBe('user-1');
    expect(decoded.email).toBe('john@example.com');
    expect(decoded.role).toBe('PATRON');
    expect(decoded.iat).toBeDefined();
    expect(decoded.exp).toBeGreaterThan(decoded.iat);
  });

  it('creates a token with three JWT segments', () => {
    const token = signToken(payload);

    expect(token.split('.')).toHaveLength(3);
  });

  it('rejects a malformed token', () => {
    expect(() => verifyToken('invalid-token')).toThrow('Invalid token');
  });

  it('rejects a token with an invalid signature', () => {
    const token = signToken(payload);
    const tamperedToken = `${token.slice(0, -1)}x`;

    expect(() => verifyToken(tamperedToken)).toThrow('Invalid token');
  });

  it('rejects an expired token', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T12:00:00.000Z'));

    const token = signToken(payload);

    vi.setSystemTime(new Date('2026-12-06T21:00:00.000Z'));

    expect(() => verifyToken(token)).toThrow('Token expired');
  });

  it('rejects signing when JWT_SECRET is missing', () => {
    delete process.env.JWT_SECRET;

    expect(() => signToken(payload)).toThrow(
      'JWT_SECRET must be configured',
    );
  });

  it('rejects signing when JWT_SECRET is too short', () => {
    process.env.JWT_SECRET = 'short-secret';

    expect(() => signToken(payload)).toThrow(
      'JWT_SECRET must be configured',
    );
  });

  it('rejects verification when JWT_SECRET is missing', () => {
    const token = signToken(payload);

    delete process.env.JWT_SECRET;

    expect(() => verifyToken(token)).toThrow(
      'JWT_SECRET is not configured',
    );
  });
});
