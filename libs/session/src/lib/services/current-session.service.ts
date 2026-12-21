import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import type { Request, Response } from 'express';
import { ZodError } from 'zod';

import { SessionStore } from './session.store';
import { SessionCookieService } from './session-cookie.service';
import { AuthenticatedPrincipal } from '../models/session.models';

@Injectable()
export class CurrentSessionService {
  constructor(
    private readonly _sessionStore: SessionStore,
    private readonly _sessionCookie: SessionCookieService,
  ) {}

  /**
   * @description
   * 1. Read the configured session cookie.
   * 2. Reject malformed session identifiers.
   * 3. Load session from Redis.
   * 4. Session does not exist.
   * 5. Check session validity.
   * 6. Return only the principal.
   * */
  async requirePrincipal(
    request: Request,
    response: Response,
  ): Promise<AuthenticatedPrincipal> {
    response.setHeader('Cache-Control', 'private, no-store');

    const sessionId = this._sessionCookie.read(request);

    if (!sessionId) {
      throw new UnauthorizedException('Authentication required');
    }

    const validId = /^[A-Za-z0-9_-]{43}$/.test(sessionId);

    if (!validId) {
      this._sessionCookie.clear(response);

      throw new UnauthorizedException('Invalid session');
    }

    let session: Awaited<ReturnType<SessionStore['get']>>;

    try {
      session = await this._sessionStore.get(sessionId);
    } catch (error) {
      if (error instanceof ZodError || error instanceof SyntaxError) {
        this._sessionCookie.clear(response);

        throw new UnauthorizedException('Invalid session data');
      }

      throw new ServiceUnavailableException('Session storage unavailable');
    }

    if (!session) {
      this._sessionCookie.clear(response);

      throw new UnauthorizedException('Session expired or revoked');
    }

    if (session.refreshExpiresAt <= Date.now()) {
      this._sessionCookie.clear(response);

      throw new UnauthorizedException('Session expired');
    }

    return {
      userId: session.userId,
      identityId: session.identityId,
      roles: session.roles,
      accessExpiresAt: session.accessExpiresAt,
    };
  }
}
