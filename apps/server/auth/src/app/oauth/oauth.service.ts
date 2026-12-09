import { createHash, randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AuthEnv } from '../../env';
import { OAuthStateStore } from './oauth-state.store';

import type { StartOAuthInput, StartOAuthResult } from './oauth.types';

@Injectable()
export class OAuthService {
  constructor(
    private readonly _config: ConfigService<AuthEnv, true>,
    private readonly _stateStore: OAuthStateStore,
  ) {}

  async startAuthentication(input: StartOAuthInput): Promise<StartOAuthResult> {
    const codeVerifier = randomBytes(32).toString('base64url');
    const state = randomBytes(32).toString('base64url');
    const nonce = randomBytes(32).toString('base64url');
    const codeChallenge = createHash('sha256')
      .update(codeVerifier, 'ascii')
      .digest('base64url');
    const client = {
      id: this._config.getOrThrow(
        `OIDC_${input.application === 'admin' ? 'ADMIN' : 'STOREFRONT'}_BFF_CLIENT_ID`,
        {
          infer: true,
        },
      ),
      redirectUri: this._config.getOrThrow(`OIDC_${input.application === 'admin' ? 'ADMIN' : 'STOREFRONT'}_BFF_REDIRECT_URI`, {
        infer: true,
      }),
    };
    const baseUrl = this._config
      .getOrThrow('KEYCLOAK_BASE_URL', {
        infer: true,
      })
      .replace(/\/+$/, '');
    const realm = this._config.getOrThrow('KEYCLOAK_REALM', { infer: true });
    const authorizationUrl = new URL(
      `${baseUrl}/realms/${encodeURIComponent(realm)}` +
        '/protocol/openid-connect/auth',
    );

    authorizationUrl.searchParams.set('client_id', client.id);
    authorizationUrl.searchParams.set('response_type', 'code');
    authorizationUrl.searchParams.set('redirect_uri', client.redirectUri);
    authorizationUrl.searchParams.set('scope', 'openid profile email');
    authorizationUrl.searchParams.set('state', state);
    authorizationUrl.searchParams.set('nonce', nonce);
    authorizationUrl.searchParams.set('code_challenge', codeChallenge);
    authorizationUrl.searchParams.set('code_challenge_method', 'S256');

    await this._stateStore.save(state, {
      application: input.application,
      flow: input.flow,
      codeVerifier,
      nonce,
      redirectUri: client.redirectUri,
      createdAt: new Date().toISOString(),
    });

    return {
      authorizationUrl: authorizationUrl.toString(),
      state,
    };
  }
}
