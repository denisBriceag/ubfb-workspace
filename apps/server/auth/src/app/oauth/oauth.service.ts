import { createHash, randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AuthEnv } from '../../env';
import { OAuthStateStore } from './oauth-state.store';

import type {
  OAuthApplication,
  StartOAuthInput,
  StartOAuthResult,
} from './oauth.types';
import { OidcProvider } from './oidic-provider.service';
import {
  InvalidOAuthCallbackError,
  OAuthAccessDeniedError,
  OAuthStateInvalidError,
} from './oauth.errors';
import { RefreshedAuthentication, VerifiedAuthentication } from './oidic.types';
import { Role, STAFF_ROLES } from '@ubfb-workspace/contracts/auth';

@Injectable()
export class OAuthService {
  constructor(
    private readonly _config: ConfigService<AuthEnv, true>,
    private readonly _stateStore: OAuthStateStore,
    private readonly _oidcProvider: OidcProvider,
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
        `OIDC_${input.application === 'admin' ? 'ADMIN' : 'STOREFRONT'}_GATEWAY_CLIENT_ID`,
        {
          infer: true,
        },
      ),
      redirectUri: this._config.getOrThrow(
        `OIDC_${input.application === 'admin' ? 'ADMIN' : 'STOREFRONT'}_GATEWAY_REDIRECT_URI`,
        {
          infer: true,
        },
      ),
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

  /**
   * @description 1. We validate basic callback parameters
   * 2. Atomically read and delete the OAuth state.
   * 3. Ensure the transaction belongs to this app.
   * 4. Verify that the redirect URI was not changed.
   * 5. Exchange code and verify tokens with jose.
   * 6. Check if the user may access this application.
   * 7. Return verified identity and token data.
   * */
  async completeAuthentication(input: {
    application: OAuthApplication;
    code: string;
    state: string;
  }): Promise<VerifiedAuthentication> {
    const { application, code, state } = input;

    if (
      !/^[A-Za-z0-9_-]{43}$/.test(state) ||
      typeof code !== 'string' ||
      !code.trim() ||
      code.length > 4096
    ) {
      throw new InvalidOAuthCallbackError();
    }

    const savedState = await this._stateStore.consume(state);

    if (!savedState) {
      throw new OAuthStateInvalidError();
    }

    if (savedState.application !== application || savedState.flow !== 'login') {
      throw new OAuthStateInvalidError();
    }

    const expectedRedirectUri = this._oidcProvider.getRedirectUri(application);

    if (savedState.redirectUri !== expectedRedirectUri) {
      throw new OAuthStateInvalidError();
    }

    const authentication = await this._oidcProvider.exchangeCode({
      application,
      code,
      codeVerifier: savedState.codeVerifier,
      nonce: savedState.nonce,
      redirectUri: savedState.redirectUri,
    });

    this._assertApplicationAccess(application, authentication.roles);

    return authentication;
  }

  private _assertApplicationAccess(
    application: OAuthApplication,
    roles: string[],
  ): void {
    switch (application) {
      case 'admin': {
        const isStaff = roles.some((role) => STAFF_ROLES.has(role as Role));

        if (!isStaff) {
          throw new OAuthAccessDeniedError();
        }

        return;
      }

      case 'storefront': {
        if (!roles.includes(Role.CUSTOMER)) {
          throw new OAuthAccessDeniedError();
        }

        return;
      }

      default:
        throw new OAuthAccessDeniedError();
    }
  }

  /**
   * @description
   * 1. Ask Keycloak to refresh tokens.
   * 2. Verify current application access.
   * 3. Return the verified result.
   * */
  async refreshTokens(input: {
    application: OAuthApplication;
    refreshToken: string;
    expectedIdentityId: string;
    originalIdToken: string;
  }): Promise<RefreshedAuthentication> {
    const refreshed = await this._oidcProvider.refreshTokens(input);

    this._assertApplicationAccess(input.application, refreshed.roles);

    return refreshed;
  }
}
