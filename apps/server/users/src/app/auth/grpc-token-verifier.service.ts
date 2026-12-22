import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { status } from '@grpc/grpc-js';
import { RpcException } from '@nestjs/microservices';

import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload } from 'jose';

const JWKS_UNAVAILABLE_CODES = new Set([
  'ERR_JWKS_TIMEOUT',
  'ERR_JWKS_INVALID',
  'ERR_JOSE_GENERIC',
]);

@Injectable()
export class GrpcTokenVerifier {
  private readonly _issuer: string;
  private readonly _audience: string;
  private readonly _jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(private readonly _config: ConfigService) {
    const baseUrl = this._config
      .getOrThrow<string>('KEYCLOAK_BASE_URL')
      .replace(/\/+$/, '');

    const realm = this._config.getOrThrow<string>('KEYCLOAK_REALM');

    this._audience = this._config.getOrThrow<string>('OIDC_API_AUDIENCE');
    this._issuer = `${baseUrl}/realms/${realm}`;
    this._jwks = createRemoteJWKSet(
      new URL(`${this._issuer}/protocol/openid-connect/certs`),
      {
        timeoutDuration: 5_000,
      },
    );
  }

  get audience(): string {
    return this._audience;
  }

  async verify(token: string): Promise<JWTPayload> {
    try {
      const { payload } = await jwtVerify(token, this._jwks, {
        issuer: this._issuer,
        audience: this._audience,
        algorithms: ['RS256'],
        requiredClaims: ['sub', 'iat', 'exp'],
      });

      return payload;
    } catch (error) {
      if (
        error instanceof errors.JOSEError &&
        JWKS_UNAVAILABLE_CODES.has(error.code)
      ) {
        throw new RpcException({
          code: status.UNAVAILABLE,
          message: 'Identity provider keys unavailable',
        });
      }

      if (error instanceof errors.JOSEError) {
        throw new RpcException({
          code: status.UNAUTHENTICATED,
          message: 'Invalid or expired access token',
        });
      }

      throw new RpcException({
        code: status.UNAVAILABLE,
        message: 'Token verification unavailable',
      });
    }
  }
}
