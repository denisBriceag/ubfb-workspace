import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';

import { SESSION_OPTIONS, type SessionOptions } from '../models/session.models';

type AppEnv = {
  NODE_ENV: 'development' | 'test' | 'production';
};

@Injectable()
export class SessionCookieService {
  constructor(
    @Inject(SESSION_OPTIONS)
    private readonly _options: SessionOptions,
    private readonly _config: ConfigService<AppEnv, true>,
  ) {}

  private get _secure(): boolean {
    return (
      this._config.getOrThrow('NODE_ENV', {
        infer: true,
      }) === 'production'
    );
  }

  read(request: Request): string | null {
    const value = request.cookies?.[this._options.cookieName];

    return typeof value === 'string' ? value : null;
  }

  set(
    response: Response,
    sessionId: string,
    requestedTtlSeconds = this._options.ttlSeconds,
  ): void {
    response.cookie(this._options.cookieName, sessionId, {
      httpOnly: true,
      secure: this._secure,
      sameSite: 'lax',
      path: '/',
      maxAge: Math.min(this._options.ttlSeconds, requestedTtlSeconds) * 1000,
    });
  }

  clear(response: Response): void {
    response.clearCookie(this._options.cookieName, {
      httpOnly: true,
      secure: this._secure,
      sameSite: 'lax',
      path: '/',
    });
  }
}
