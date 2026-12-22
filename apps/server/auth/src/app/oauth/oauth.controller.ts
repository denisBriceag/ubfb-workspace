import { Controller } from '@nestjs/common';

import {
  GrpcInvalidArgumentException,
  GrpcUnimplementedException,
  RpcException,
} from '@nestjs/microservices';

import {
  AuthServiceController,
  AuthServiceControllerMethods,
  AuthenticationApplication,
  AuthenticationFlow,
  StartAuthenticationRequest,
  StartAuthenticationResponse,
  CompleteAuthenticationRequest,
  CompleteAuthenticationResponse,
  RefreshTokensRequest,
  RefreshTokensResponse,
} from '@ubfb-workspace/grpc-contracts/auth';

import { errors as joseErrors } from 'jose';
import { status } from '@grpc/grpc-js';

import { OAuthService } from './oauth.service';
import { OAuthApplication } from './oauth.types';
import {
  InvalidRefreshResponseError,
  OidcExchangeRejectedError,
  OidcProviderUnavailableError,
  OidcVerificationError,
  RefreshTokenRejectedError,
} from './oidic.errors';
import {
  InvalidOAuthCallbackError,
  OAuthAccessDeniedError,
  OAuthStateInvalidError,
} from './oauth.errors';
import {
  AuthRpcPermission,
  RequireAuthRpcPermission,
} from '../grpc-security/auth-rpc-permission';
import { isJwksUnavailable } from '../jwks-unavailable.util';

@Controller()
@AuthServiceControllerMethods()
export class OAuthController implements AuthServiceController {
  constructor(private readonly _oauthService: OAuthService) {}

  @RequireAuthRpcPermission(AuthRpcPermission.LOGIN_START)
  async startAuthentication(
    request: StartAuthenticationRequest,
  ): Promise<StartAuthenticationResponse> {
    if (request.flow === AuthenticationFlow.AUTHENTICATION_FLOW_REGISTRATION) {
      throw new GrpcUnimplementedException(
        'Registration flow is not implemented yet',
      );
    }

    if (request.flow !== AuthenticationFlow.AUTHENTICATION_FLOW_LOGIN) {
      throw new GrpcInvalidArgumentException('Invalid authentication flow');
    }

    let application: 'admin' | 'storefront';

    switch (request.application) {
      case AuthenticationApplication.AUTHENTICATION_APPLICATION_ADMIN:
        application = 'admin';
        break;
      case AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT:
        application = 'storefront';
        break;
      default:
        throw new GrpcInvalidArgumentException(
          'Invalid authentication application',
        );
    }

    return this._oauthService.startAuthentication({
      application,
      flow: 'login',
    });
  }

  /**
   * @description 1. Convert transport enum to domain type.
   * 2. Validate input before consuming OAuth state
   * 3. Execute domain logic.
   * 4. Map domain result to gRPC response.
   * */
  @RequireAuthRpcPermission(AuthRpcPermission.LOGIN_COMPLETE)
  async completeAuthentication(
    request: CompleteAuthenticationRequest,
  ): Promise<CompleteAuthenticationResponse> {
    const application = this._resolveApplication(request.application);

    if (
      !application ||
      typeof request.code !== 'string' ||
      !request.code.trim() ||
      request.code.length > 4096 ||
      typeof request.state !== 'string' ||
      !/^[A-Za-z0-9_-]{43}$/.test(request.state)
    ) {
      throw new RpcException({
        code: status.INVALID_ARGUMENT,
        message: 'Invalid authentication request',
      });
    }

    try {
      const result = await this._oauthService.completeAuthentication({
        application,
        code: request.code,
        state: request.state,
      });

      return {
        identityId: result.identityId,
        email: result.email,
        emailVerified: result.emailVerified,
        roles: result.roles,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        idToken: result.idToken,
        accessExpiresIn: result.accessExpiresIn,
        refreshExpiresIn: result.refreshExpiresIn,
      };
    } catch (error) {
      if (error instanceof InvalidOAuthCallbackError) {
        throw new RpcException({
          code: status.INVALID_ARGUMENT,
          message: 'Invalid OAuth callback',
        });
      }

      if (error instanceof OAuthStateInvalidError) {
        throw new RpcException({
          code: status.FAILED_PRECONDITION,
          message: 'OAuth state is invalid or expired',
        });
      }

      if (error instanceof OAuthAccessDeniedError) {
        throw new RpcException({
          code: status.PERMISSION_DENIED,
          message: 'Application access denied',
        });
      }

      if (error instanceof OidcExchangeRejectedError) {
        throw new RpcException({
          code: status.UNAUTHENTICATED,
          message: 'OIDC code exchange rejected',
        });
      }

      if (
        error instanceof OidcProviderUnavailableError ||
        isJwksUnavailable(error)
      ) {
        throw new RpcException({
          code: status.UNAVAILABLE,
          message: 'Identity provider unavailable',
        });
      }

      if (
        error instanceof OidcVerificationError ||
        error instanceof joseErrors.JOSEError
      ) {
        throw new RpcException({
          code: status.UNAUTHENTICATED,
          message: 'OIDC token verification failed',
        });
      }

      throw new RpcException({
        code: status.INTERNAL,
        message: 'Authentication could not be completed',
      });
    }
  }

  @RequireAuthRpcPermission(AuthRpcPermission.TOKEN_REFRESH)
  async refreshTokens(
    request: RefreshTokensRequest,
  ): Promise<RefreshTokensResponse> {
    const application = this._resolveApplication(request.application);

    if (
      !application ||
      !request.refreshToken ||
      request.refreshToken.length > 16_384 ||
      !request.expectedIdentityId ||
      request.expectedIdentityId.length > 255 ||
      !request.originalIdToken ||
      request.originalIdToken.length > 16_384
    ) {
      throw new RpcException({
        code: status.INVALID_ARGUMENT,
        message: 'Invalid refresh request',
      });
    }

    try {
      return await this._oauthService.refreshTokens({
        application,
        refreshToken: request.refreshToken,
        expectedIdentityId: request.expectedIdentityId,
        originalIdToken: request.originalIdToken,
      });
    } catch (error) {
      if (error instanceof RefreshTokenRejectedError) {
        throw new RpcException({
          code: status.UNAUTHENTICATED,
          message: 'Refresh token rejected',
        });
      }

      if (error instanceof OAuthAccessDeniedError) {
        throw new RpcException({
          code: status.PERMISSION_DENIED,
          message: 'Application access denied',
        });
      }

      if (
        error instanceof OidcProviderUnavailableError ||
        error instanceof InvalidRefreshResponseError ||
        isJwksUnavailable(error)
      ) {
        throw new RpcException({
          code: status.UNAVAILABLE,
          message: 'Identity provider unavailable',
        });
      }

      if (
        error instanceof OidcVerificationError ||
        error instanceof joseErrors.JOSEError
      ) {
        throw new RpcException({
          code: status.UNAUTHENTICATED,
          message: 'Refreshed token verification failed',
        });
      }

      throw new RpcException({
        code: status.INTERNAL,
        message: 'Token refresh failed',
      });
    }
  }

  private _resolveApplication(
    application: AuthenticationApplication,
  ): OAuthApplication | null {
    switch (application) {
      case AuthenticationApplication.AUTHENTICATION_APPLICATION_ADMIN:
        return 'admin';

      case AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT:
        return 'storefront';

      default:
        return null;
    }
  }
}
