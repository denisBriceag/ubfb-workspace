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
  sessionRefreshPatchSchema,
  SessionRefreshPatch,
} from '../models/session.models';

const REFRESH_LOCK_TTL_MS = 25_000;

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

  private _getRefreshLockKey(sessionId: string): string {
    return `${this._getKey(sessionId)}:refresh-lock`;
  }

  async tryAcquireRefreshLock(
    sessionId: string,
    owner: string,
  ): Promise<boolean> {
    const result = await this._redis.client.set(
      this._getRefreshLockKey(sessionId),
      owner,
      {
        NX: true,
        PX: REFRESH_LOCK_TTL_MS,
      },
    );

    return result === 'OK';
  }

  async releaseRefreshLock(sessionId: string, owner: string): Promise<void> {
    await this._redis.client.eval(
      `
    if redis.call('GET', KEYS[1]) == ARGV[1] then
      return redis.call('DEL', KEYS[1])
    end

    return 0
    `,
      {
        keys: [this._getRefreshLockKey(sessionId)],
        arguments: [owner],
      },
    );
  }

  async revokeIfRefreshUnchanged(
    sessionId: string,
    owner: string,
    expectedRefreshToken: string,
  ): Promise<boolean> {
    const result = await this._redis.client.eval(
      `
    if redis.call('GET', KEYS[2]) ~= ARGV[1] then
      return 0
    end

    local raw = redis.call('GET', KEYS[1])

    if not raw then
      return 0
    end

    local session = cjson.decode(raw)

    if session.refreshToken ~= ARGV[2] then
      return 0
    end

    redis.call('DEL', KEYS[1])

    return 1
    `,
      {
        keys: [this._getKey(sessionId), this._getRefreshLockKey(sessionId)],
        arguments: [owner, expectedRefreshToken],
      },
    );

    return Number(result) === 1;
  }

  async commitRefresh(
    sessionId: string,
    owner: string,
    expectedRefreshToken: string,
    createdAt: string,
    update: SessionRefreshPatch,
  ): Promise<boolean> {
    const patch = sessionRefreshPatchSchema.parse(update);

    const result = await this._redis.client.eval(
      `
    -- 1. Only the lock owner may write.
    if redis.call('GET', KEYS[2]) ~= ARGV[1] then
      return 0
    end

    -- 2. Session must still exist.
    local raw = redis.call('GET', KEYS[1])

    if not raw then
      return 0
    end

    local session = cjson.decode(raw)

    -- 3. Reject stale refresh results.
    if session.refreshToken ~= ARGV[2] then
      return 0
    end

    local patch = cjson.decode(ARGV[3])

    -- 4. Replace only refreshable fields.
    session.accessToken = patch.accessToken
    session.refreshToken = patch.refreshToken
    session.accessExpiresAt = patch.accessExpiresAt
    session.refreshExpiresAt = patch.refreshExpiresAt
    session.roles = patch.roles

    -- 5. Slide expiry to the idle deadline, capped at createdAt + max TTL.
    local idleDeadline = tonumber(patch.refreshExpiresAt)
    local ttl = math.min(idleDeadline, tonumber(ARGV[4])) - tonumber(ARGV[5])

    if ttl <= 0 then
      redis.call('DEL', KEYS[1])

      return 0
    end

    redis.call(
      'SET',
      KEYS[1],
      cjson.encode(session),
      'PX',
      math.floor(ttl)
    )

    return 1
    `,
      {
        keys: [this._getKey(sessionId), this._getRefreshLockKey(sessionId)],
        arguments: [
          owner,
          expectedRefreshToken,
          JSON.stringify(patch),
          String(Date.parse(createdAt) + this._options.ttlSeconds * 1000),
          String(Date.now()),
        ],
      },
    );

    return Number(result) === 1;
  }

  async create(
    principal: SessionPrincipal,
    requestedTtlSeconds = this._options.ttlSeconds,
  ): Promise<string> {
    const validated = sessionPrincipalSchema.parse(principal);
    const sessionId = randomBytes(32).toString('base64url');
    const session: SessionRecord = {
      ...validated,
      createdAt: new Date().toISOString(),
    };
    const ttl = Math.min(this._options.ttlSeconds, requestedTtlSeconds);
    const result = await this._redis.client.set(
      this._getKey(sessionId),
      JSON.stringify(session),
      {
        EX: ttl,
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
