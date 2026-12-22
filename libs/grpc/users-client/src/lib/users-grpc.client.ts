import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import type { ClientGrpc } from '@nestjs/microservices';

import { Metadata } from '@grpc/grpc-js';
import { firstValueFrom, timeout } from 'rxjs';

import {
  EnsureUserResponse,
  GetUserByIdentityResponse,
  GetUserResponse,
  USERS_SERVICE_NAME,
  UsersServiceClient,
} from '@ubfb-workspace/grpc-contracts/users';
import { ServiceAccessTokenProvider } from '@ubfb-workspace/service-identity';

import { USERS_GRPC_CLIENT } from './users-grpc.const';

@Injectable()
export class UsersGrpcClient implements OnModuleInit {
  private _usersService!: UsersServiceClient;

  constructor(
    @Inject(USERS_GRPC_CLIENT)
    private readonly _client: ClientGrpc,
    private readonly _serviceTokens: ServiceAccessTokenProvider,
  ) {}

  onModuleInit(): void {
    this._usersService =
      this._client.getService<UsersServiceClient>(USERS_SERVICE_NAME);
  }

  async getUser(id: string): Promise<GetUserResponse> {
    const metadata = await this._createMetadata();

    return firstValueFrom(
      this._usersService
        .getUser({ id }, metadata)
        .pipe(timeout({ first: 5000 })),
    );
  }

  async getUserByIdentity(
    identityId: string,
  ): Promise<GetUserByIdentityResponse> {
    const metadata = await this._createMetadata();

    return firstValueFrom(
      this._usersService
        .getUserByIdentity({ identityId }, metadata)
        .pipe(timeout({ first: 5000 })),
    );
  }

  async ensureUser(
    identityId: string,
    userAccessToken: string,
  ): Promise<EnsureUserResponse> {
    const metadata = await this._createMetadata(userAccessToken);

    return firstValueFrom(
      this._usersService
        .ensureUser({ identityId }, metadata)
        .pipe(timeout({ first: 10_000 })),
    );
  }

  private async _createMetadata(userAccessToken?: string): Promise<Metadata> {
    const serviceAccessToken = await this._serviceTokens.getToken();
    const metadata = new Metadata();

    metadata.set('authorization', `Bearer ${serviceAccessToken}`);

    if (userAccessToken) {
      metadata.set('x-end-user-authorization', `Bearer ${userAccessToken}`);
    }

    return metadata;
  }
}
