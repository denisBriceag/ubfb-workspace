import 'reflect-metadata';

import { resolve } from 'node:path';

import type { INestMicroservice } from '@nestjs/common';
import { Controller, Module } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { NestFactory, Reflector } from '@nestjs/core';
import type { ClientGrpcProxy } from '@nestjs/microservices';
import {
  ClientProxyFactory,
  GrpcExceptionFilter,
  Transport,
} from '@nestjs/microservices';

import { AuthGrpcClient } from '@ubfb-workspace/auth-client';
import {
  AuthenticationApplication,
  AuthServiceControllerMethods,
} from '@ubfb-workspace/grpc-contracts/auth';
import { ServiceAccessTokenProvider } from '@ubfb-workspace/service-identity';

import {
  AuthRpcPermission,
  RequireAuthRpcPermission,
} from './auth-rpc-permission';
import type { AuthRpcTokenVerifier } from './auth-rpc-token-verifier.service';
import { AuthRpcGuard } from './auth-rpc.guard';

const URL = '127.0.0.1:50971';
const handled: string[] = [];

@Controller()
@AuthServiceControllerMethods()
class FakeAuthController {
  @RequireAuthRpcPermission(AuthRpcPermission.LOGIN_START)
  startAuthentication() {
    handled.push('start');

    return { authorizationUrl: 'http://keycloak.test', state: 's' };
  }

  completeAuthentication() {
    return {};
  }

  refreshTokens() {
    return {};
  }
}

@Module({ controllers: [FakeAuthController] })
class FakeAuthModule {}

describe('service token retry over gRPC', () => {
  let server: INestMicroservice;
  let proxy: ClientGrpcProxy;
  let acceptedToken: string;
  let issued: number;
  let client: AuthGrpcClient;

  beforeAll(async () => {
    const options = {
      package: 'auth',
      protoPath: resolve(
        __dirname,
        '../../../../../../libs/grpc/contracts/proto/auth.proto',
      ),
      url: URL,
    };
    const verifier = {
      audience: 'custom-api',
      verify: async (token: string) => ({
        azp: 'storefront-gateway-s2s',
        resource_access: {
          'custom-api': {
            roles: token === acceptedToken ? ['auth.login.start'] : [],
          },
        },
      }),
    } as unknown as AuthRpcTokenVerifier;

    server = await NestFactory.createMicroservice(FakeAuthModule, {
      transport: Transport.GRPC,
      options,
      logger: false,
    });
    server.useGlobalFilters(new GrpcExceptionFilter());
    server.useGlobalGuards(new AuthRpcGuard(new Reflector(), verifier));
    await server.listen();
    proxy = ClientProxyFactory.create({
      transport: Transport.GRPC,
      options,
    }) as unknown as ClientGrpcProxy;
  });

  beforeEach(() => {
    issued = 0;
    handled.length = 0;
    vi.stubGlobal('fetch', async () =>
      Response.json({
        access_token: `token-${++issued}`,
        token_type: 'Bearer',
        expires_in: 300,
      }),
    );

    const config = { getOrThrow: () => 'x' } as unknown as ConfigService;

    client = new AuthGrpcClient(proxy, new ServiceAccessTokenProvider(config));
    client.onModuleInit();
  });

  afterEach(() => vi.unstubAllGlobals());

  afterAll(async () => {
    proxy?.close();
    await server?.close();
  });

  const login = () =>
    client.startLogin(
      AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT,
    );

  it('replaces a rejected token and retries', async () => {
    acceptedToken = 'token-2';

    await expect(login()).resolves.toMatchObject({ state: 's' });
    expect(issued).toBe(2);
    expect(handled).toEqual(['start']);
  });

  it('retries only once', async () => {
    acceptedToken = 'none';

    await expect(login()).rejects.toMatchObject({ code: 13 });
    expect(issued).toBe(2);
    expect(handled).toEqual([]);
  });
});
