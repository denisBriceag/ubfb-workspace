import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import type { Response } from 'express';

import {
  AuthenticatedRequest,
  IS_PUBLIC_KEY,
  SessionCookieService,
} from '@ubfb-workspace/session';

import { REFRESH_BEFORE_MS } from './auth-session.constants';
import { AuthenticatedSessionService } from './authenticated-session.service';

@Injectable()
export class FreshAccessTokenGuard implements CanActivate {
  constructor(
    private readonly _reflector: Reflector,
    private readonly _authenticatedSession: AuthenticatedSessionService,
    private readonly _cookies: SessionCookieService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this._reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const response = context.switchToHttp().getResponse<Response>();
    const principal = request.auth;

    if (!principal) {
      throw new UnauthorizedException();
    }

    if (principal.accessExpiresAt > Date.now() + REFRESH_BEFORE_MS) {
      return true;
    }

    const sessionId = this._cookies.read(request);

    if (!sessionId) {
      throw new UnauthorizedException();
    }

    try {
      const fresh = await this._authenticatedSession.getFreshSession(sessionId);

      request.auth = {
        userId: fresh.userId,
        identityId: fresh.identityId,
        roles: fresh.roles,
        accessExpiresAt: fresh.accessExpiresAt,
      };

      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        this._cookies.clear(response);
      }

      throw error;
    }
  }
}
