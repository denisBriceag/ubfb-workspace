import { createHash } from 'node:crypto';

import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';
import { z } from 'zod';

import type { AuthEnv } from '../../env';
import type { OAuthState } from './oauth.types';

const oauthStateSchema = z.object({
  application: z.enum(['admin', 'storefront']),
  flow: z.literal('login'),
  codeVerifier: z.string().min(43),
  nonce: z.string().min(32),
  redirectUri: z.url(),
  createdAt: z.iso.datetime(),
});

@Injectable()
export class OAuthStateStore implements OnModuleInit, OnModuleDestroy {
  private readonly _logger = new Logger(OAuthStateStore.name);
  private readonly _client: ReturnType<typeof createClient>;
  private readonly _ttlSeconds = 300;

  constructor(config: ConfigService<AuthEnv, true>) {
    this._client = createClient({
      socket: {
        host: config.getOrThrow('REDIS_HOST', {
          infer: true,
        }),
        port: config.getOrThrow('REDIS_PORT', {
          infer: true,
        }),
      },
    });

    this._client.on('error', (error) => {
      this._logger.error('OAuth Redis connection error', error);
    });
  }

  async onModuleInit(): Promise<void> {
    await this._client.connect();
  }

  async onModuleDestroy(): Promise<void> {
    if (this._client.isOpen) {
      await this._client.close();
    }
  }

  private _key(state: string): string {
    const hash = createHash('sha256').update(state).digest('hex');

    return `oauth:state:${hash}`;
  }

  async save(state: string, data: OAuthState): Promise<void> {
    const validated = oauthStateSchema.parse(data);

    const result = await this._client.set(
      this._key(state),
      JSON.stringify(validated),
      {
        expiration: { type: 'EX', value: this._ttlSeconds },
        condition: 'NX',
      },
    );

    if (result !== 'OK') {
      throw new Error('OAuth state could not be saved');
    }
  }

  async consume(state: string): Promise<OAuthState | null> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(state)) {
      return null;
    }

    const raw = await this._client.getDel(this._key(state));

    if (typeof raw !== 'string') {
      return null;
    }

    try {
      const result = oauthStateSchema.safeParse(JSON.parse(raw));

      return result.success ? result.data : null;
    } catch {
      return null;
    }
  }
}
