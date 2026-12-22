import 'reflect-metadata';

import type { ConfigService } from '@nestjs/config';

import { exportJWK, generateKeyPair, SignJWT } from 'jose';

import { AuthRpcTokenVerifier } from './grpc-security/auth-rpc-token-verifier.service';
import { KeycloakJwks } from './keycloak-jwks.service';
import { OidcProvider } from './oauth/oidic-provider.service';

const ISSUER = 'http://keycloak.test/realms/test';

const config = {
  getOrThrow: (key: string) =>
    ({
      KEYCLOAK_BASE_URL: 'http://keycloak.test',
      KEYCLOAK_REALM: 'test',
      OIDC_API_AUDIENCE: 'custom-api',
      OIDC_STOREFRONT_GATEWAY_CLIENT_ID: 'storefront-web-gateway',
    })[key] ?? 'unused',
} as unknown as ConfigService;

describe('KeycloakJwks', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fetches the keys once for the guard and the refresh that follows', async () => {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const jwk = { ...(await exportJWK(publicKey)), kid: 'k', alg: 'RS256' };
    const sign = (azp: string) =>
      new SignJWT({ azp })
        .setProtectedHeader({ alg: 'RS256', kid: 'k' })
        .setIssuer(ISSUER)
        .setAudience('custom-api')
        .setSubject('user-1')
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(privateKey);
    const serviceToken = await sign('storefront-gateway-s2s');
    const accessToken = await sign('storefront-web-gateway');
    const requests: string[] = [];

    vi.stubGlobal('fetch', async (url: string | URL) => {
      const endpoint = String(url).split('/').pop() ?? '';

      requests.push(endpoint);

      return endpoint === 'certs'
        ? Response.json({ keys: [jwk] })
        : Response.json({
            access_token: accessToken,
            refresh_token: 'rotated',
            token_type: 'Bearer',
            expires_in: 300,
            refresh_expires_in: 1800,
          });
    });

    const jwks = new KeycloakJwks(config);

    await new AuthRpcTokenVerifier(config, jwks).verify(serviceToken);

    const refreshed = await new OidcProvider(config, jwks).refreshTokens({
      application: 'storefront',
      refreshToken: 'current',
      expectedIdentityId: 'user-1',
      originalIdToken: 'unused',
    });

    expect(refreshed.refreshToken).toBe('rotated');
    expect(requests).toEqual(['certs', 'token']);
  });
});
