import { DynamicModule, Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { RedisConnection } from './services/redis-connection.service';
import { SessionCookieService } from './services/session-cookie.service';
import { SessionStore } from './services/session.store';

import { SESSION_OPTIONS, type SessionOptions } from './models/session.models';
import { CurrentSessionService } from './services/current-session.service';
import { RolesGuard } from './guards/roles.guard';
import { SessionAuthGuard } from './guards/session.guard';

@Module({})
export class SessionModule {
  static register(options: SessionOptions): DynamicModule {
    if (!Number.isSafeInteger(options.ttlSeconds) || options.ttlSeconds <= 0) {
      throw new Error('Invalid session TTL');
    }

    return {
      module: SessionModule,
      imports: [ConfigModule],
      providers: [
        {
          provide: SESSION_OPTIONS,
          useValue: options,
        },
        RedisConnection,
        SessionStore,
        SessionCookieService,
        CurrentSessionService,
        SessionAuthGuard,
        RolesGuard,
      ],
      exports: [
        SessionStore,
        SessionCookieService,
        CurrentSessionService,
        SessionAuthGuard,
        RolesGuard,
      ],
    };
  }
}
