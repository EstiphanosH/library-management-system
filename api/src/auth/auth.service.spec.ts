
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';

import { AuthService } from './auth.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('AuthService', () => {
  let service: AuthService;

  const originalJwtSecret = process.env.JWT_SECRET;

  const mockPrisma = {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    process.env.JWT_SECRET =
      'test-jwt-secret-that-is-at-least-32-characters-long';

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  // --------------------------------------------------
  // REGISTER TESTS
  // --------------------------------------------------

  describe('register', () => {
    const validInput = {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      password: 'Password123',
    };

    it('registers a new user successfully', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      mockPrisma.user.create.mockResolvedValue({
        id: 'user-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        role: 'PATRON',
      });

      const result = await service.register(validInput);

      expect(result.user).toEqual({
        id: 'user-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        role: 'PATRON',
      });

      expect(result.accessToken).toBeDefined();
      expect(result.accessToken.split('.')).toHaveLength(3);
    });
    
      it('rejects an undefined email', async () => {
          await expect(
            service.register({
              ...validInput,
              email: undefined as unknown as string,
            }),
          ).rejects.toBeInstanceOf(BadRequestException);

          expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
          expect(mockPrisma.user.create).not.toHaveBeenCalled();
        });
        it('rejects an undefined email', async () => {
      await expect(
        service.register({
          ...validInput,
          email: undefined as unknown as string,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });

      it('rejects a non-string password', async () => {
        await expect(
          service.register({
            ...validInput,
            password: 12345678 as unknown as string,
          }),
        ).rejects.toBeInstanceOf(BadRequestException);

        expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
        expect(mockPrisma.user.create).not.toHaveBeenCalled();
      });


    it('normalizes email and trims user names', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      mockPrisma.user.create.mockResolvedValue({
        id: 'user-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        role: 'PATRON',
      });

      await service.register({
        ...validInput,
        firstName: ' John ',
        lastName: ' Doe ',
        email: ' JOHN@EXAMPLE.COM ',
      });

      expect(mockPrisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            firstName: 'John',
            lastName: 'Doe',
            email: 'john@example.com',
          }),
        }),
      );
    });

    it('hashes the password before storing it', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      mockPrisma.user.create.mockResolvedValue({
        id: 'user-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        role: 'PATRON',
      });

      await service.register(validInput);

      const storedPassword =
        mockPrisma.user.create.mock.calls[0][0].data.password;

      expect(storedPassword).not.toBe(validInput.password);
      expect(storedPassword).toMatch(/^scrypt:[^:]+:[^:]+$/);
    });

    it('does not return the password in the registration response', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      mockPrisma.user.create.mockResolvedValue({
        id: 'user-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        role: 'PATRON',
      });

      const result = await service.register(validInput);

      expect(result.user).not.toHaveProperty('password');
    });

    it('rejects an already registered email', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'existing-user',
        email: 'john@example.com',
      });

      await expect(
        service.register(validInput),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });

    it.each([
      {
        ...validInput,
        firstName: '',
      },
      {
        ...validInput,
        lastName: '',
      },
      {
        ...validInput,
        email: 'invalid-email',
      },
      {
        ...validInput,
        password: '123',
      },
      {
        ...validInput,
        password: '',
      },
    ])('rejects invalid registration input', async (input) => {
      await expect(
        service.register(input),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });
  });

  // --------------------------------------------------
  // LOGIN TESTS
  // --------------------------------------------------

  describe('login', () => {
    const validInput = {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      password: 'Password123',
    };

    it.each([
      ['unsupported hash scheme', 'bcrypt:salt:hash'],
      ['missing salt', 'scrypt::abc'],
      ['missing hash', 'scrypt:salt:'],
      ['hash with incorrect length', 'scrypt:salt:00'],
    ])('rejects a malformed stored password hash: %s', async (_case, storedPassword) => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'john@example.com',
        password: storedPassword,
        role: 'PATRON',
      });

      await expect(
        service.login({
          email: 'john@example.com',
          password: 'Password123',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('logs in a user with valid credentials', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      mockPrisma.user.create.mockResolvedValue({
        id: 'user-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        role: 'PATRON',
      });

      // Register first to generate a real password hash.
      await service.register(validInput);

      const storedPassword =
        mockPrisma.user.create.mock.calls[0][0].data.password;

      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        password: storedPassword,
        role: 'PATRON',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.login({
        email: 'john@example.com',
        password: 'Password123',
      });

      expect(result.user.id).toBe('user-1');
      expect(result.accessToken).toBeDefined();
      expect(result.accessToken.split('.')).toHaveLength(3);
      expect(result.user).not.toHaveProperty('password');
    });

    it('normalizes email during login', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({
          email: ' JOHN@EXAMPLE.COM ',
          password: 'Password123',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: {
          email: 'john@example.com',
        },
      });
    });

    it('rejects an incorrect password', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'john@example.com',
        password: 'invalid-password-hash',
        role: 'PATRON',
      });

      await expect(
        service.login({
          email: 'john@example.com',
          password: 'WrongPassword123',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects an unknown email address', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({
          email: 'unknown@example.com',
          password: 'Password123',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects missing email or password', async () => {
      await expect(
        service.login({
          email: '',
          password: 'Password123',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      await expect(
        service.login({
          email: 'john@example.com',
          password: '',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });
  });
});
