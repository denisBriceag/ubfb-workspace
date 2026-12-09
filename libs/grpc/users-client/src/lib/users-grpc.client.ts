import { Inject, Injectable, OnModuleInit } from '@nestjs/common';

import type { ClientGrpc } from '@nestjs/microservices';

import { firstValueFrom, timeout } from 'rxjs';

import { USERS_GRPC_CLIENT } from './users-grpc.const';
import {
  EnsureUserResponse,
  GetUserByIdentityResponse,
  GetUserResponse,
  USERS_SERVICE_NAME,
  UsersServiceClient,
} from '@ubfb-workspace/contracts/grpc/users';

@Injectable()
export class UsersGrpcClient implements OnModuleInit {
  private _usersService!: UsersServiceClient;

  constructor(
    @Inject(USERS_GRPC_CLIENT)
    private readonly _client: ClientGrpc,
  ) {}

  onModuleInit(): void {
    this._usersService =
      this._client.getService<UsersServiceClient>(USERS_SERVICE_NAME);
  }

  getUser(id: string): Promise<GetUserResponse> {
    return firstValueFrom(
      this._usersService.getUser({ id }).pipe(timeout({ first: 5000 })),
    );
  }

  getUserByIdentity(identityId: string): Promise<GetUserByIdentityResponse> {
    return firstValueFrom(
      this._usersService
        .getUserByIdentity({ identityId })
        .pipe(timeout({ first: 5000 })),
    );
  }

  ensureUser(identityId: string): Promise<EnsureUserResponse> {
    return firstValueFrom(
      this._usersService
        .ensureUser({ identityId })
        .pipe(timeout({ first: 5000 })),
    );
  }
}
