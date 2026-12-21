import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import type { ClientGrpc } from '@nestjs/microservices';

import { firstValueFrom, timeout } from 'rxjs';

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

import { AUTH_GRPC_CLIENT } from './auth-grpc.const';

@Injectable()
export class AuthGrpcClient implements OnModuleInit {
  private _authService!: AuthServiceClient;

  constructor(
    @Inject(AUTH_GRPC_CLIENT)
    private readonly _client: ClientGrpc,
  ) {}

  onModuleInit(): void {
    this._authService =
      this._client.getService<AuthServiceClient>(AUTH_SERVICE_NAME);
  }

  startLogin(
    application: AuthenticationApplication,
  ): Promise<StartAuthenticationResponse> {
    return firstValueFrom(
      this._authService
        .startAuthentication({
          application,
          flow: AuthenticationFlow.AUTHENTICATION_FLOW_LOGIN,
        })
        .pipe(timeout({ first: 5000 })),
    );
  }

  async completeAuthentication(
    request: CompleteAuthenticationRequest,
  ): Promise<CompleteAuthenticationResponse> {
    return firstValueFrom(
      this._authService
        .completeAuthentication(request)
        .pipe(timeout({ first: 20_000 })),
    );
  }

  async refreshTokens(
    request: RefreshTokensRequest,
  ): Promise<RefreshTokensResponse> {
    return firstValueFrom(
      this._authService.refreshTokens(request).pipe(timeout({ first: 16_000 })),
    );
  }
}
