import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { z } from 'zod';

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.string(),
  expires_in: z.number().int().positive(),
});

interface CachedToken {
  value: string;
  expiresAt: number;
}

@Injectable()
export class ServiceAccessTokenProvider {
  private _cached: CachedToken | null = null;
  private _pending: Promise<string> | null = null;

  constructor(private readonly _config: ConfigService) {}

  /**
   * @description
   * If a token has at least 30 seconds of lifetime remaining - reuse it
   * */
  async getToken(): Promise<string> {
    const now = Date.now();

    if (this._cached && this._cached.expiresAt > now + 30_000) {
      return this._cached.value;
    }

    if (!this._pending) {
      this._pending = this._requestToken().finally(() => {
        this._pending = null;
      });
    }

    return this._pending;
  }

  invalidate(rejectedToken: string): void {
    if (this._cached?.value === rejectedToken) {
      this._cached = null;
    }
  }

  private async _requestToken(): Promise<string> {
    const baseUrl = this._config
      .getOrThrow<string>('KEYCLOAK_BASE_URL')
      .replace(/\/+$/, '');
    const realm = this._config.getOrThrow<string>('KEYCLOAK_REALM');
    const clientId = this._config.getOrThrow<string>('S2S_CLIENT_ID');
    const clientSecret = this._config.getOrThrow<string>('S2S_CLIENT_SECRET');
    const credentials = Buffer.from(
      `${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`,
    ).toString('base64');
    const endpoint =
      `${baseUrl}/realms/${encodeURIComponent(realm)}` +
      '/protocol/openid-connect/token';

    let response: Response;

    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${credentials}`,
        },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new ServiceUnavailableException(
        'Service authentication unavailable',
      );
    }

    if (!response.ok) {
      throw new ServiceUnavailableException('Service authentication failed');
    }

    const raw: unknown = await response.json().catch(() => null);
    const parsed = tokenResponseSchema.safeParse(raw);

    if (!parsed.success || parsed.data.token_type.toLowerCase() !== 'bearer') {
      throw new ServiceUnavailableException('Invalid service token response');
    }

    const token = parsed.data;

    this._cached = {
      value: token.access_token,
      expiresAt: Date.now() + token.expires_in * 1000,
    };

    return token.access_token;
  }
}
