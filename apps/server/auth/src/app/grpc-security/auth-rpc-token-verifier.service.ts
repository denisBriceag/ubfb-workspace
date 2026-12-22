import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RpcException } from '@nestjs/microservices';

import { errors, jwtVerify, type JWTPayload } from 'jose';
import { status } from '@grpc/grpc-js';

import { isJwksUnavailable } from '../jwks-unavailable.util';
import { KeycloakJwks } from '../keycloak-jwks.service';
import { ServiceTokenRejectedException } from './service-token-rejected.exception';

@Injectable()
export class AuthRpcTokenVerifier {
  private readonly _audience: string;

  constructor(
    config: ConfigService,
    private readonly _jwks: KeycloakJwks,
  ) {
    this._audience = config.getOrThrow<string>('OIDC_API_AUDIENCE');
  }

  get audience(): string {
    return this._audience;
  }

  async verify(accessToken: string): Promise<JWTPayload> {
    try {
      const { payload } = await jwtVerify(accessToken, this._jwks.keys, {
        issuer: this._jwks.issuer,
        audience: this._audience,
        algorithms: ['RS256'],
        requiredClaims: ['sub', 'iat', 'exp'],
      });

      return payload;
    } catch (error) {
      if (isJwksUnavailable(error)) {
        throw new RpcException({
          code: status.UNAVAILABLE,
          message: 'JWKS unavailable',
        });
      }

      if (error instanceof errors.JOSEError) {
        throw new ServiceTokenRejectedException('Invalid service credentials');
      }

      throw new RpcException({
        code: status.UNAVAILABLE,
        message: 'Service token verification unavailable',
      });
    }
  }
}
