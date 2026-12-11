
import { describe, it, expect, vi, afterEach } from 'vitest';
import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('connects to the database during module initialization', async () => {
    const service = new PrismaService();

    const connectSpy = vi
      .spyOn(service, '$connect')
      .mockResolvedValue(undefined);

    const logSpy = vi
      .spyOn(console, 'log')
      .mockImplementation(() => {});

    await service.onModuleInit();

    expect(connectSpy).toHaveBeenCalledOnce();
    expect(logSpy).toHaveBeenCalledWith(
      'Database connected successfully.',
    );
  });

  it('disconnects from the database during module destruction', async () => {
    const service = new PrismaService();

    const disconnectSpy = vi
      .spyOn(service, '$disconnect')
      .mockResolvedValue(undefined);

    const logSpy = vi
      .spyOn(console, 'log')
      .mockImplementation(() => {});

    await service.onModuleDestroy();

    expect(disconnectSpy).toHaveBeenCalledOnce();
    expect(logSpy).toHaveBeenCalledWith(
      'Database disconnected successfully.',
    );
  });
});
