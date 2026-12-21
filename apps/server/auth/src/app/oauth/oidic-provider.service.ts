import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { createRemoteJWKSet, decodeJwt, jwtVerify } from 'jose';
import { z } from 'zod';

import type { OAuthApplication } from './oauth.types';

import type {
  RefreshedAuthentication,
  VerifiedAuthentication,
} from './oidic.types';
import {
  OidcExchangeError,
  OidcVerificationError,
  OidcProviderUnavailableError,
  OidcExchangeRejectedError,
  RefreshTokenRejectedError,
  InvalidRefreshResponseError,
} from './oidic.errors';
import { AuthEnv } from '../../env';

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  id_token: z.string().min(1),
  token_type: z.string(),
  expires_in: z.number().int().positive(),
  refresh_expires_in: z.number().int().nonnegative(),
});


const refreshResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  id_token: z.string().min(1).optional(),
  token_type: z.string(),
  expires_in: z.number().int().positive(),
  refresh_expires_in: z.number().int().positive(),
});

const accessClaimsSchema = z.object({
  resource_access: z
    .record(
      z.string(),
      z.object({
        roles: z.array(z.string()),
      }),
    )
    .optional(),
});

interface OidcClient {
  id: string;
  secret: string;
  redirectUri: string;
}

interface ExchangeCodeInput {
  application: OAuthApplication;
  code: string;
  codeVerifier: string;
  nonce: string;
  redirectUri: string;
}

@Injectable()
export class OidcProvider {
  private readonly _issuer: string;
  private readonly _jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(private readonly _config: ConfigService<AuthEnv, true>) {
    const baseUrl = this._config
      .getOrThrow<string>('KEYCLOAK_BASE_URL', { infer: true })
      .replace(/\/+$/, '');
    const realm = this._config.getOrThrow<string>('KEYCLOAK_REALM', {
      infer: true,
    });

    this._issuer = `${baseUrl}/realms/${encodeURIComponent(realm)}`;

    this._jwks = createRemoteJWKSet(
      new URL(`${this._issuer}/protocol/openid-connect/certs`),
      {
        timeoutDuration: 5_000,
      },
    );
  }

  private _getClient(application: OAuthApplication): OidcClient {
    switch (application) {
      case 'admin':
        return {
          id: this._config.getOrThrow<string>('OIDC_ADMIN_GATEWAY_CLIENT_ID', {
            infer: true,
          }),
          secret: this._config.getOrThrow<string>(
            'OIDC_ADMIN_GATEWAY_CLIENT_SECRET',
            { infer: true },
          ),
          redirectUri: this._config.getOrThrow<string>(
            'OIDC_ADMIN_GATEWAY_REDIRECT_URI',
            { infer: true },
          ),
        };

      case 'storefront':
        return {
          id: this._config.getOrThrow<string>(
            'OIDC_STOREFRONT_GATEWAY_CLIENT_ID',
            {
              infer: true,
            },
          ),
          secret: this._config.getOrThrow<string>(
            'OIDC_STOREFRONT_GATEWAY_CLIENT_SECRET',
            { infer: true },
          ),
          redirectUri: this._config.getOrThrow<string>(
            'OIDC_STOREFRONT_GATEWAY_REDIRECT_URI',
            { infer: true },
          ),
        };

      default:
        throw new OidcVerificationError('Unknown OAuth application');
    }
  }

  getRedirectUri(application: OAuthApplication): string {
    return this._getClient(application).redirectUri;
  }

  /**
   * @description
   * 1. Prepare OAuth refresh grant.
   * 2. Distinguish invalid_grant from provider failures.
   * 3. Validate the Keycloak response shape.
   * 4. Verify the NEW access token with jose.
   * 5. Validate refreshed ID Token, if Keycloak sent one.
   * 6. Return only the fields needed to update the session.
   * */
  async refreshTokens(input: {
    application: OAuthApplication;
    refreshToken: string;
    expectedIdentityId: string;
    originalIdToken: string;
  }): Promise<RefreshedAuthentication> {
    const client = this._getClient(input.application);

    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: input.refreshToken,
    });

    const response = await this._requestToken(client, body);

    if (!response.ok) {
      if (response.status === 400) {
        const raw: unknown = await response.json().catch(() => null);

        const errorResponse = z
          .object({
            error: z.string(),
          })
          .safeParse(raw);

        if (
          errorResponse.success &&
          errorResponse.data.error === 'invalid_grant'
        ) {
          throw new RefreshTokenRejectedError();
        }
      }

      throw new OidcProviderUnavailableError();
    }

    const raw: unknown = await response.json().catch(() => null);

    const parsed = refreshResponseSchema.safeParse(raw);

    if (!parsed.success) {
      throw new InvalidRefreshResponseError();
    }

    const tokens = parsed.data;

    if (tokens.token_type.toLowerCase() !== 'bearer') {
      throw new InvalidRefreshResponseError();
    }

    const access = await this._verifyAccessToken(
      tokens.access_token,
      client.id,
    );

    if (access.identityId !== input.expectedIdentityId) {
      throw new OidcVerificationError(
        'Refreshed token belongs to another identity',
      );
    }

    if (tokens.id_token) {
      await this._verifyRefreshedIdToken({
        token: tokens.id_token,
        originalIdToken: input.originalIdToken,
        expectedIdentityId: input.expectedIdentityId,
        clientId: client.id,
      });
    }

    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      accessExpiresIn: tokens.expires_in,
      refreshExpiresIn: tokens.refresh_expires_in,
      roles: access.roles,
    };
  }

  async exchangeCode(
    input: ExchangeCodeInput,
  ): Promise<VerifiedAuthentication> {
    const client = this._getClient(input.application);

    if (input.redirectUri !== client.redirectUri) {
      throw new OidcVerificationError('Redirect URI mismatch');
    }

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code: input.code,
      redirect_uri: client.redirectUri,
      code_verifier: input.codeVerifier,
    });

    const response = await this._requestToken(client, body);

    if (response.status === 400 || response.status === 401) {
      throw new OidcExchangeRejectedError();
    }

    if (!response.ok) {
      throw new OidcProviderUnavailableError();
    }

    const parsed = tokenResponseSchema.safeParse(await response.json());

    if (!parsed.success) {
      throw new OidcExchangeError('Invalid token endpoint response');
    }

    const tokens = parsed.data;

    if (tokens.token_type.toLowerCase() !== 'bearer') {
      throw new OidcVerificationError('Unexpected token type');
    }

    const identity = await this._verifyIdToken(
      tokens.id_token,
      client.id,
      input.nonce,
    );

    const access = await this._verifyAccessToken(
      tokens.access_token,
      client.id,
    );

    if (identity.identityId !== access.identityId) {
      throw new OidcVerificationError('Token subject mismatch');
    }

    return {
      identityId: identity.identityId,
      email: identity.email,
      emailVerified: identity.emailVerified,
      roles: access.roles,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      idToken: tokens.id_token,
      accessExpiresIn: tokens.expires_in,
      refreshExpiresIn: tokens.refresh_expires_in,
    };
  }

  private async _requestToken(
    client: OidcClient,
    body: URLSearchParams,
  ): Promise<Response> {
    const credentials = Buffer.from(
      `${encodeURIComponent(client.id)}:${encodeURIComponent(client.secret)}`,
    ).toString('base64');

    try {
      return await fetch(`${this._issuer}/protocol/openid-connect/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${credentials}`,
          Accept: 'application/json',
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new OidcProviderUnavailableError();
    }
  }

  private async _verifyIdToken(
    token: string,
    clientId: string,
    expectedNonce: string,
  ) {
    const { payload } = await jwtVerify(token, this._jwks, {
      issuer: this._issuer,
      audience: clientId,
      algorithms: ['RS256'],
      clockTolerance: '5s',
      requiredClaims: ['sub', 'iat', 'exp', 'nonce'],
    });

    if (
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      payload.nonce !== expectedNonce
    ) {
      throw new OidcVerificationError('Invalid ID token identity or nonce');
    }

    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];

    if (
      audiences.some((aud) => aud !== clientId) ||
      (payload.azp !== undefined && payload.azp !== clientId)
    ) {
      throw new OidcVerificationError('Invalid ID token audience');
    }

    return {
      identityId: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : '',
      emailVerified: payload.email_verified === true,
    };
  }

  private async _verifyAccessToken(token: string, expectedClientId: string) {
    const audience = this._config.getOrThrow<string>('OIDC_API_AUDIENCE', {
      infer: true,
    });

    const { payload } = await jwtVerify(token, this._jwks, {
      issuer: this._issuer,
      audience,
      algorithms: ['RS256'],
      clockTolerance: '5s',
      requiredClaims: ['sub', 'iat', 'exp'],
    });

    if (
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      payload.azp !== expectedClientId
    ) {
      throw new OidcVerificationError(
        'Invalid access token identity or client',
      );
    }

    const parsed = accessClaimsSchema.safeParse(payload);

    if (!parsed.success) {
      throw new OidcVerificationError('Invalid role claims');
    }

    return {
      identityId: payload.sub,
      roles: parsed.data.resource_access?.[audience]?.roles ?? [],
    };
  }

  private async _verifyRefreshedIdToken(input: {
    token: string;
    originalIdToken: string;
    expectedIdentityId: string;
    clientId: string;
  }): Promise<void> {
    const original = decodeJwt(input.originalIdToken);

    if (
      original.sub !== input.expectedIdentityId ||
      typeof original.nonce !== 'string'
    ) {
      throw new OidcVerificationError('Invalid original identity context');
    }

    const { payload } = await jwtVerify(input.token, this._jwks, {
      issuer: this._issuer,
      audience: input.clientId,
      algorithms: ['RS256'],
      requiredClaims: ['sub', 'iat', 'exp'],
    });

    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];

    if (
      payload.sub !== input.expectedIdentityId ||
      audiences.some((aud) => aud !== input.clientId)
    ) {
      throw new OidcVerificationError('Refreshed ID token identity mismatch');
    }

    if (payload.azp !== original.azp) {
      throw new OidcVerificationError('Refreshed ID token client mismatch');
    }

    if (payload.nonce !== undefined && payload.nonce !== original.nonce) {
      throw new OidcVerificationError('Refreshed ID token nonce mismatch');
    }

    if (
      payload.auth_time !== undefined &&
      payload.auth_time !== original.auth_time
    ) {
      throw new OidcVerificationError('Refreshed ID token auth_time mismatch');
    }
  }
}
