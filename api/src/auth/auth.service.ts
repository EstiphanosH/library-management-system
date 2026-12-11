import { Injectable, ConflictException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { PrismaService } from '../prisma/prisma.service.js';
import { signToken } from '../common/jwt.js';
const scrypt = promisify(scryptCallback);
async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64) as Buffer;
  return `scrypt:${salt}:${key.toString('hex')}`;
}
async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split(':');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const derived = await scrypt(password, salt, 64) as Buffer;
  const expected = Buffer.from(hash, 'hex');
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}
@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}
  async register(input: { firstName: string; lastName: string; email: string; password: string }) {
    const firstName = input.firstName?.trim(); const lastName = input.lastName?.trim();
    const email = input.email?.trim().toLowerCase(); const password = input.password;
    if (!firstName || !lastName || !/^\S+@\S+\.\S+$/.test(email ?? '') || typeof password !== 'string' || password.length < 8)
      throw new BadRequestException('Provide firstName, lastName, a valid email, and a password of at least 8 characters.');
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException('Email is already registered');
    const user = await this.prisma.user.create({ data: { firstName, lastName, email, password: await hashPassword(password) }, select: { id: true, firstName: true, lastName: true, email: true, role: true } });
    return { user, accessToken: signToken({ sub: user.id, email: user.email, role: user.role }) };
  }
  async login(input: { email: string; password: string }) {
    const email = input.email?.trim().toLowerCase();
    if (!email || !input.password) throw new BadRequestException('Email and password are required');
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(input.password, user.password))) throw new UnauthorizedException('Invalid email or password');
    const { password: _password, ...safeUser } = user;
    return { user: safeUser, accessToken: signToken({ sub: user.id, email: user.email, role: user.role }) };
  }
}
