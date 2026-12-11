import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { verifyToken, type JwtPayload } from './jwt.js';

declare module 'express-serve-static-core' { interface Request { user?: JwtPayload } }
@Injectable()
export class AuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');
    try { request.user = verifyToken(header.slice(7)); return true; }
    catch { throw new UnauthorizedException('Invalid or expired token'); }
  }
}
@Injectable()
export class LibrarianGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (!request.user) throw new UnauthorizedException();
    if (request.user.role !== 'LIBRARIAN') throw new ForbiddenException('Librarian access required');
    return true;
  }
}
