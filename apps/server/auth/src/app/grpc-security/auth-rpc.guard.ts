import { Reflector } from '@nestjs/core';
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';

import { Metadata, status } from '@grpc/grpc-js';

import {
  AUTH_RPC_PERMISSION_KEY,
  type AuthRpcPermission,
} from './auth-rpc-permission';
import { AuthenticationApplication } from '@ubfb-workspace/grpc-contracts/auth';

import { AuthRpcTokenVerifier } from './auth-rpc-token-verifier.service';
import { ServiceTokenRejectedException } from './service-token-rejected.exception';

interface AuthRpcRequest {
  application?: unknown;
}

const APPLICATION_BY_CALLER = new Map<string, AuthenticationApplication>([
  ['admin-gateway-s2s', AuthenticationApplication.AUTHENTICATION_APPLICATION_ADMIN],
  [
    'storefront-gateway-s2s',
    AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT,
  ],
]);

@Injectable()
export class AuthRpcGuard implements CanActivate {
  constructor(
    private readonly _reflector: Reflector,
    private readonly _verifier: AuthRpcTokenVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermission = this._reflector.get<AuthRpcPermission>(
      AUTH_RPC_PERMISSION_KEY,
      context.getHandler(),
    );

    if (!requiredPermission) {
      throw new RpcException({
        code: status.INTERNAL,
        message: 'RPC permission is not configured',
      });
    }

    const rpc = context.switchToRpc();
    const metadata = rpc.getContext<Metadata>();

    if (!metadata || typeof metadata.get !== 'function') {
      throw new RpcException({
        code: status.INTERNAL,
        message: 'Service credentials missing',
      });
    }

    const token = this._readServiceToken(metadata);
    const claims = await this._verifier.verify(token);
    const callerClientId = claims.azp;

    if (typeof callerClientId !== 'string') {
      throw new RpcException({
        code: status.INTERNAL,
        message: 'Unknown service caller',
      });
    }

    const expectedApplication = APPLICATION_BY_CALLER.get(callerClientId);

    if (expectedApplication === undefined) {
      throw new RpcException({
        code: status.INTERNAL,
        message: 'Service caller is not allowed',
      });
    }

    if (!this._hasServicePermission(claims, requiredPermission)) {
      throw new ServiceTokenRejectedException('Service permission denied');
    }

    const request = rpc.getData<AuthRpcRequest>();

    if (!request || request.application !== expectedApplication) {
      throw new RpcException({
        code: status.INTERNAL,
        message: 'Application does not match caller',
      });
    }

    return true;
  }

  private _readServiceToken(metadata: Metadata): string {
    const values = metadata.get('authorization');

    if (values.length !== 1 || typeof values[0] !== 'string') {
      throw new RpcException({
        code: status.INTERNAL,
        message: 'Service authentication required',
      });
    }

    const match = /^Bearer ([^\s]+)$/.exec(values[0]);

    if (!match) {
      throw new RpcException({
        code: status.INTERNAL,
        message: 'Invalid service authorization header',
      });
    }

    return match[1];
  }

  private _hasServicePermission(
    claims: Record<string, unknown>,
    permission: AuthRpcPermission,
  ): boolean {
    const resourceAccess = claims['resource_access'];

    if (
      !resourceAccess ||
      typeof resourceAccess !== 'object' ||
      Array.isArray(resourceAccess)
    ) {
      return false;
    }

    const backendApi = (resourceAccess as Record<string, unknown>)[
      this._verifier.audience
    ];

    if (
      !backendApi ||
      typeof backendApi !== 'object' ||
      Array.isArray(backendApi)
    ) {
      return false;
    }

    const roles = (backendApi as Record<string, unknown>)['roles'];

    return Array.isArray(roles) && roles.includes(permission);
  }
}
