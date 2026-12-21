import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';

import { status } from '@grpc/grpc-js';

import { Role } from '@ubfb-workspace/contracts/auth';
import { EnsureUserRequest } from '@ubfb-workspace/grpc-contracts/users';

import { GrpcTokenVerifier } from '../grpc-token-verifier.service';
import {
  GRPC_CALLER,
  type AuthenticatedGrpcMetadata,
} from '../grpc-auth.types';
import { readBearerToken } from '../read-bearer-token.util';

const USER_CLIENT_BY_SERVICE: Record<string, string> = {
  'admin-gateway-s2s': 'admin-web-gateway',
  'storefront-gateway-s2s': 'storefront-web-gateway',
};

@Injectable()
export class EnsureSelfGuard implements CanActivate {
  constructor(private readonly _verifier: GrpcTokenVerifier) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rpc = context.switchToRpc();
    const metadata = rpc.getContext<AuthenticatedGrpcMetadata>();
    const request = rpc.getData<EnsureUserRequest>();
    const caller = metadata[GRPC_CALLER];

    if (!caller) {
      throw new RpcException({
        code: status.UNAUTHENTICATED,
        message: 'Service authentication required',
      });
    }

    const userToken = readBearerToken(metadata, 'x-end-user-authorization');
    const claims = await this._verifier.verify(userToken);
    const expectedClient = USER_CLIENT_BY_SERVICE[caller.clientId];

    if (!expectedClient || claims.azp !== expectedClient) {
      throw new RpcException({
        code: status.PERMISSION_DENIED,
        message: 'Invalid user delegation',
      });
    }

    if (
      typeof claims.sub !== 'string' ||
      !request ||
      typeof request.identityId !== 'string' ||
      request.identityId !== claims.sub
    ) {
      throw new RpcException({
        code: status.PERMISSION_DENIED,
        message: 'Identity mismatch',
      });
    }

    const resources = claims['resource_access'];
    const backendRoles =
      resources && typeof resources === 'object'
        ? (resources as Record<string, unknown>)[this._verifier.audience]
        : undefined;
    const rawRoles =
      backendRoles && typeof backendRoles === 'object'
        ? (backendRoles as Record<string, unknown>)['roles']
        : undefined;
    const roles: string[] = Array.isArray(rawRoles)
      ? rawRoles.filter((value): value is string => typeof value === 'string')
      : [];
    const allowedRoles =
      caller.clientId === 'admin-gateway-s2s'
        ? [
            Role.SUPER_ADMIN,
            Role.ADMIN,
            Role.CONTENT_MANAGER,
            Role.ORDER_MANAGER,
          ]
        : [Role.CUSTOMER];

    if (!allowedRoles.some((role) => roles.includes(role))) {
      throw new RpcException({
        code: status.PERMISSION_DENIED,
        message: 'User is not authorized',
      });
    }

    return true;
  }
}
