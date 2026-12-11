
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';

import { AuthGuard, LibrarianGuard } from './auth.guard.js';
import { signToken } from './jwt.js';

describe('AuthGuard', () => {
  let guard: AuthGuard;

  const originalSecret = process.env.JWT_SECRET;

  beforeEach(() => {
    process.env.JWT_SECRET =
      'test-jwt-secret-that-is-at-least-32-characters-long';

    guard = new AuthGuard();
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  function createContext(authorization?: string) {
    const request: any = {
      headers: authorization ? { authorization } : {},
    };

    return {
      request,
      context: {
        switchToHttp: () => ({
          getRequest: () => request,
        }),
      } as any,
    };
  }

  it('allows a request with a valid Bearer token', () => {
    const token = signToken({
      sub: 'user-1',
      email: 'john@example.com',
      role: 'PATRON',
    });

    const { context, request } = createContext(`Bearer ${token}`);

    expect(guard.canActivate(context)).toBe(true);
    expect(request.user.sub).toBe('user-1');
    expect(request.user.role).toBe('PATRON');
  });

  it('rejects a request without an authorization header', () => {
    const { context } = createContext();

    expect(() => guard.canActivate(context)).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a request without the Bearer prefix', () => {
    const { context } = createContext('Basic abc123');

    expect(() => guard.canActivate(context)).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects an invalid token', () => {
    const { context } = createContext('Bearer invalid-token');

    expect(() => guard.canActivate(context)).toThrow(
      UnauthorizedException,
    );
  });
});

describe('LibrarianGuard', () => {
  let guard: LibrarianGuard;

  beforeEach(() => {
    guard = new LibrarianGuard();
  });

  function createContext(user?: any) {
    const request: any = { user };

    return {
      context: {
        switchToHttp: () => ({
          getRequest: () => request,
        }),
      } as any,
    };
  }

  it('allows a librarian', () => {
    const { context } = createContext({
      sub: 'librarian-1',
      email: 'librarian@example.com',
      role: 'LIBRARIAN',
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('rejects a patron', () => {
    const { context } = createContext({
      sub: 'user-1',
      email: 'john@example.com',
      role: 'PATRON',
    });

    expect(() => guard.canActivate(context)).toThrow(
      ForbiddenException,
    );
  });

  it('rejects a request without an authenticated user', () => {
    const { context } = createContext();

    expect(() => guard.canActivate(context)).toThrow(
      UnauthorizedException,
    );
  });
});
