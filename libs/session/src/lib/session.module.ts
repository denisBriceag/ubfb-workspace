import { DynamicModule, Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { RedisConnection } from './redis-connection.service';
import { SessionCookieService } from './session-cookie.service';
import { SessionStore } from './session-store.service';

import { SESSION_OPTIONS, type SessionOptions } from './session.types';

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
      ],
      exports: [SessionStore, SessionCookieService],
    };
  }
}
