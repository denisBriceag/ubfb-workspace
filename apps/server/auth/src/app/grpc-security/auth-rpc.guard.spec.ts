import 'reflect-metadata';

import type { ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';

import { Metadata, status } from '@grpc/grpc-js';

import { AuthenticationApplication } from '@ubfb-workspace/grpc-contracts/auth';

import { KeycloakJwks } from '../keycloak-jwks.service';
import { AUTH_RPC_PERMISSION_KEY } from './auth-rpc-permission';
import { AuthRpcTokenVerifier } from './auth-rpc-token-verifier.service';
import { AuthRpcGuard } from './auth-rpc.guard';

const AUDIENCE = 'custom-api';
const PERMISSION = 'auth.token.refresh';
const STOREFRONT =
  AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT;
const ADMIN = AuthenticationApplication.AUTHENTICATION_APPLICATION_ADMIN;

const validClaims = {
  azp: 'storefront-gateway-s2s',
  resource_access: { [AUDIENCE]: { roles: [PERMISSION] } },
};

const config = {
  getOrThrow: (key: string) =>
    ({
      KEYCLOAK_BASE_URL: 'http://keycloak.test',
      KEYCLOAK_REALM: 'test',
      OIDC_API_AUDIENCE: AUDIENCE,
    })[key],
} as unknown as ConfigService;

const createVerifier = () =>
  new AuthRpcTokenVerifier(config, new KeycloakJwks(config));

const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const unverifiedToken = `${encode({ alg: 'RS256', kid: 'k' })}.${encode({})}.AAAA`;

function run(
  options: {
    claims?: object;
    authorization?: string | null;
    application?: AuthenticationApplication;
    permission?: string | null;
  } = {},
) {
  const {
    claims = validClaims,
    authorization = 'Bearer token',
    application = STOREFRONT,
    permission = PERMISSION,
  } = options;
  const handler = () => undefined;
  const metadata = new Metadata();

  if (permission) {
    Reflect.defineMetadata(AUTH_RPC_PERMISSION_KEY, permission, handler);
  }

  if (authorization) {
    metadata.set('authorization', authorization);
  }

  const verifier = {
    audience: AUDIENCE,
    verify: async () => claims,
  } as unknown as AuthRpcTokenVerifier;

  return new AuthRpcGuard(new Reflector(), verifier).canActivate({
    getHandler: () => handler,
    switchToRpc: () => ({
      getContext: () => metadata,
      getData: () => ({ application }),
    }),
  } as unknown as ExecutionContext);
}

describe('AuthRpcGuard', () => {
  it('reads roles from the configured audience', async () => {
    await expect(run()).resolves.toBe(true);
  });

  it.each([
    ['missing token', { authorization: null }],
    ['malformed header', { authorization: 'Basic abc' }],
    ['unconfigured permission', { permission: null }],
    ['missing caller', { claims: { ...validClaims, azp: undefined } }],
    ['unknown caller', { claims: { ...validClaims, azp: 'other' } }],
    ['missing role', { claims: { ...validClaims, resource_access: {} } }],
    ['application mismatch', { application: ADMIN }],
  ])('rejects %s with INTERNAL', async (_name, options) => {
    await expect(run(options)).rejects.toMatchObject({
      error: { code: status.INTERNAL },
    });
  });
});

describe('AuthRpcTokenVerifier', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['HTTP 502', () => new Response('', { status: 502 })],
    ['a non-JSON body', () => new Response('<html>')],
    ['a malformed key set', () => Response.json({})],
  ])('reports %s from JWKS as UNAVAILABLE', async (_name, respond) => {
    vi.stubGlobal('fetch', async () => respond());

    await expect(
      createVerifier().verify(unverifiedToken),
    ).rejects.toMatchObject({ error: { code: status.UNAVAILABLE } });
  });

  it('rejects an invalid token with INTERNAL', async () => {
    await expect(
      createVerifier().verify('not-a-jwt'),
    ).rejects.toMatchObject({ error: { code: status.INTERNAL } });
  });
});
