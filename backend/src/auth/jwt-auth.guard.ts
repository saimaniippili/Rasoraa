import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

export interface SessionUser {
  userId: string;
  phone: string;
  role: UserRole;
}

export type AuthenticatedRequest = Request & { user?: SessionUser };

export function getSessionToken(request: Request): string | undefined {
  const cookie = request.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('rasoraa_session='))
    ?.slice('rasoraa_session='.length);
  const authorization = request.headers.authorization;
  return cookie || (authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined);
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = getSessionToken(request);
    if (!token) throw new UnauthorizedException('Sign in to continue.');

    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; phone: string; role: UserRole }>(token);
      request.user = { userId: payload.sub, phone: payload.phone, role: payload.role };
      return true;
    } catch {
      throw new UnauthorizedException('Your session has expired. Please sign in again.');
    }
  }
}

@Injectable()
export class OptionalJwtAuthGuard extends JwtAuthGuard {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!getSessionToken(request)) return true;
    return super.canActivate(context);
  }
}
