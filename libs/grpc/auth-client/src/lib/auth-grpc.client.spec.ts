import 'reflect-metadata';

import type { ClientGrpc } from '@nestjs/microservices';

import { status } from '@grpc/grpc-js';
import { NEVER } from 'rxjs';

import { AuthenticationApplication } from '@ubfb-workspace/grpc-contracts/auth';
import type { ServiceAccessTokenProvider } from '@ubfb-workspace/service-identity';

import { AuthGrpcClient } from './auth-grpc.client';

describe('AuthGrpcClient', () => {
  afterEach(() => vi.useRealTimers());

  it('reports a login start timeout as DEADLINE_EXCEEDED after 8s', async () => {
    vi.useFakeTimers();

    const client = new AuthGrpcClient(
      {
        getService: () => ({ startAuthentication: () => NEVER }),
      } as unknown as ClientGrpc,
      { getToken: async () => 'token' } as ServiceAccessTokenProvider,
    );

    client.onModuleInit();

    const settled = vi.fn();
    const login = client
      .startLogin(
        AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT,
      )
      .catch(settled);

    await vi.advanceTimersByTimeAsync(7_900);
    expect(settled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(200);
    await login;
    expect(settled).toHaveBeenCalledWith(
      expect.objectContaining({ code: status.DEADLINE_EXCEEDED }),
    );
  });
});
