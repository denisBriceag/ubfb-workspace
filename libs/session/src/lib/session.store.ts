import { createHash, randomBytes } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';

import { RedisConnection } from './redis-connection.service';

import {
  SESSION_OPTIONS,
  type SessionOptions,
  type SessionPrincipal,
  type SessionRecord,
  sessionPrincipalSchema,
  sessionRecordSchema,
} from './session.types';

@Injectable()
export class SessionStore {
  constructor(
    private readonly _redis: RedisConnection,
    @Inject(SESSION_OPTIONS)
    private readonly _options: SessionOptions,
  ) {}

  private _getKey(sessionId: string): string {
    const hash = createHash('sha256').update(sessionId).digest('hex');

    return `session:${this._options.scope}:${hash}`;
  }

  async create(principal: SessionPrincipal): Promise<string> {
    const validated = sessionPrincipalSchema.parse(principal);

    const sessionId = randomBytes(32).toString('base64url');

    const session: SessionRecord = {
      ...validated,
      createdAt: new Date().toISOString(),
    };

    const result = await this._redis.client.set(
      this._getKey(sessionId),
      JSON.stringify(session),
      {
        EX: this._options.ttlSeconds,
        NX: true,
      },
    );

    if (result !== 'OK') {
      throw new Error('Could not create session');
    }

    return sessionId;
  }

  async get(sessionId: string): Promise<SessionRecord | null> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(sessionId)) {
      return null;
    }

    const value = await this._redis.client.get(this._getKey(sessionId));

    if (typeof value !== 'string') {
      return null;
    }

    let decoded: unknown;

    try {
      decoded = JSON.parse(value);
    } catch {
      return null;
    }

    const result = sessionRecordSchema.safeParse(decoded);

    return result.success ? result.data : null;
  }

  async delete(sessionId: string): Promise<void> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(sessionId)) {
      return;
    }

    await this._redis.client.del(this._getKey(sessionId));
  }
}
