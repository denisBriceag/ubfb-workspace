import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import type { ClientGrpc } from '@nestjs/microservices';

import {
  firstValueFrom,
  throwError,
  timeout,
  type MonoTypeOperatorFunction,
  type Observable,
} from 'rxjs';

import {
  AUTH_SERVICE_NAME,
  AuthServiceClient,
  AuthenticationApplication,
  AuthenticationFlow,
  StartAuthenticationResponse,
  CompleteAuthenticationResponse,
  CompleteAuthenticationRequest,
  RefreshTokensResponse,
  RefreshTokensRequest,
} from '@ubfb-workspace/grpc-contracts/auth';
import {
  isServiceTokenRejected,
  ServiceAccessTokenProvider,
} from '@ubfb-workspace/service-identity';

import { AUTH_GRPC_CLIENT } from './auth-grpc.const';
import { Metadata, status } from '@grpc/grpc-js';

const rpcTimeout = <T>(first: number): MonoTypeOperatorFunction<T> =>
  timeout({
    first,
    with: () =>
      throwError(() =>
        Object.assign(new Error('Auth RPC timed out'), {
          code: status.DEADLINE_EXCEEDED,
        }),
      ),
  });

@Injectable()
export class AuthGrpcClient implements OnModuleInit {
  private _authService!: AuthServiceClient;

  constructor(
    @Inject(AUTH_GRPC_CLIENT)
    private readonly _client: ClientGrpc,
    private readonly _serviceTokens: ServiceAccessTokenProvider,
  ) {}

  onModuleInit(): void {
    this._authService =
      this._client.getService<AuthServiceClient>(AUTH_SERVICE_NAME);
  }

  async startLogin(
    application: AuthenticationApplication,
  ): Promise<StartAuthenticationResponse> {
    return this._callWithRetry((metadata) =>
      this._authService
        .startAuthentication(
          {
            application,
            flow: AuthenticationFlow.AUTHENTICATION_FLOW_LOGIN,
          },
          metadata,
        )
        .pipe(rpcTimeout(8_000)),
    );
  }

  async completeAuthentication(
    request: CompleteAuthenticationRequest,
  ): Promise<CompleteAuthenticationResponse> {
    return this._callWithRetry((metadata) =>
      this._authService
        .completeAuthentication(request, metadata)
        .pipe(rpcTimeout(20_000)),
    );
  }

  /**
   * @description Takes the service metadata from the caller, who must get it before
   * taking the session refresh lock: the lock only outlasts the RPC timeout below.
   * For the same reason the caller handles the retry after a rejected service token.
   */
  async refreshTokens(
    request: RefreshTokensRequest,
    metadata: Metadata,
  ): Promise<RefreshTokensResponse> {
    return this._call(
      (serviceMetadata) =>
        this._authService
          .refreshTokens(request, serviceMetadata)
          .pipe(rpcTimeout(16_000)),
      metadata,
    );
  }

  async createServiceMetadata(): Promise<Metadata> {
    const token = await this._serviceTokens.getToken();
    const metadata = new Metadata();

    metadata.set('authorization', `Bearer ${token}`);

    return metadata;
  }

  private async _callWithRetry<T>(
    send: (metadata: Metadata) => Observable<T>,
  ): Promise<T> {
    try {
      return await this._call(send, await this.createServiceMetadata());
    } catch (error) {
      if (!isServiceTokenRejected(error)) {
        throw error;
      }

      return this._call(send, await this.createServiceMetadata());
    }
  }

  private async _call<T>(
    send: (metadata: Metadata) => Observable<T>,
    metadata: Metadata,
  ): Promise<T> {
    try {
      return await firstValueFrom(send(metadata));
    } catch (error) {
      if (isServiceTokenRejected(error)) {
        const [authorization] = metadata.get('authorization');

        this._serviceTokens.invalidate(
          String(authorization).replace(/^Bearer /, ''),
        );
      }

      throw error;
    }
  }
}
