import 'reflect-metadata';

import type { ConfigService } from '@nestjs/config';

import type { AuthEnv } from '../../env';
import type { KeycloakJwks } from '../keycloak-jwks.service';
import { OidcProvider } from './oidic-provider.service';
import {
  OidcExchangeRejectedError,
  OidcProviderUnavailableError,
} from './oidic.errors';

const config = {
  getOrThrow: () => 'x',
} as unknown as ConfigService<AuthEnv, true>;

describe('OidcProvider.exchangeCode', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    [400, 'invalid_grant', OidcExchangeRejectedError],
    [400, 'unauthorized_client', OidcProviderUnavailableError],
    [401, 'unauthorized_client', OidcProviderUnavailableError],
  ])('maps %i %s', async (httpStatus, error, expected) => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ error }, { status: httpStatus }),
    );

    await expect(
      new OidcProvider(config, { issuer: 'x' } as KeycloakJwks).exchangeCode({
        application: 'storefront',
        code: 'c',
        codeVerifier: 'v',
        nonce: 'n',
        redirectUri: 'x',
      }),
    ).rejects.toBeInstanceOf(expected);
  });
});
