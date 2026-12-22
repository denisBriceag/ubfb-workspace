import 'reflect-metadata';

import type { ConfigService } from '@nestjs/config';

import { status } from '@grpc/grpc-js';

import { GrpcTokenVerifier } from './grpc-token-verifier.service';

const config = {
  getOrThrow: (key: string) =>
    ({
      KEYCLOAK_BASE_URL: 'http://keycloak.test',
      KEYCLOAK_REALM: 'test',
      OIDC_API_AUDIENCE: 'custom-api',
    })[key],
} as unknown as ConfigService;

const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const unverifiedToken = `${encode({ alg: 'RS256', kid: 'k' })}.${encode({})}.AAAA`;

describe('GrpcTokenVerifier', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['HTTP 502', () => new Response('', { status: 502 })],
    ['a non-JSON body', () => new Response('<html>')],
    ['a malformed key set', () => Response.json({})],
  ])('reports %s from JWKS as UNAVAILABLE', async (_name, respond) => {
    vi.stubGlobal('fetch', async () => respond());

    await expect(
      new GrpcTokenVerifier(config).verify(unverifiedToken),
    ).rejects.toMatchObject({ error: { code: status.UNAVAILABLE } });
  });

  it('rejects an invalid token with UNAUTHENTICATED', async () => {
    await expect(
      new GrpcTokenVerifier(config).verify('not-a-jwt'),
    ).rejects.toMatchObject({ error: { code: status.UNAUTHENTICATED } });
  });
});
