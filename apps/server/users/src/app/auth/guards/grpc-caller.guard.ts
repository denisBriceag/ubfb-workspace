import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';

import { status } from '@grpc/grpc-js';
import { RpcException } from '@nestjs/microservices';

import { GrpcTokenVerifier } from '../grpc-token-verifier.service';

import {
  GRPC_CALLER,
  type AuthenticatedGrpcMetadata,
} from '../grpc-auth.types';
import { readBearerToken } from '../read-bearer-token.util';

const ALLOWED_CALLERS = new Set([
  'storefront-gateway-s2s',
  'admin-gateway-s2s',
]);

@Injectable()
export class GrpcCallerGuard implements CanActivate {
  constructor(private readonly _verifier: GrpcTokenVerifier) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const metadata = context
      .switchToRpc()
      .getContext<AuthenticatedGrpcMetadata>();

    if (!metadata || typeof metadata.get !== 'function') {
      throw new RpcException({
        code: status.UNAUTHENTICATED,
        message: 'gRPC authentication metadata missing',
      });
    }

    const token = readBearerToken(metadata, 'authorization');
    const claims = await this._verifier.verify(token);
    const clientId = claims.azp;

    if (typeof clientId !== 'string' || !ALLOWED_CALLERS.has(clientId)) {
      throw new RpcException({
        code: status.PERMISSION_DENIED,
        message: 'Service caller is not allowed',
      });
    }

    if (typeof claims.sub !== 'string') {
      throw new RpcException({
        code: status.UNAUTHENTICATED,
        message: 'Invalid service identity',
      });
    }

    metadata[GRPC_CALLER] = {
      clientId,
      subject: claims.sub,
    };

    return true;
  }
}
