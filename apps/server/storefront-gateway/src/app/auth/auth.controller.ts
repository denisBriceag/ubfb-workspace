import {
  BadGatewayException,
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Header,
  HttpException,
  Logger,
  Query,
  Req,
  Res,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Response, Request } from 'express';
import { status } from '@grpc/grpc-js';

import { AuthenticationApplication } from '@ubfb-workspace/grpc-contracts/auth';
import { AuthGrpcClient } from '@ubfb-workspace/auth-client';
import type { AuthMeResponse } from '@ubfb-workspace/contracts/storefront-api';
import { UsersGrpcClient } from '@ubfb-workspace/users-client';
import {
  AuthenticatedPrincipal,
  isValidOAuthState,
  CurrentPrincipal,
  parseSessionRoles,
  RequireRoles,
  RolesGuard,
  SessionAuthGuard,
  SessionCookieService,
  SessionStore,
} from '@ubfb-workspace/session';
import { Role } from '@ubfb-workspace/contracts/auth';
import { FreshAccessTokenGuard } from '@ubfb-workspace/auth-session';


type GatewayEnv = {
  NODE_ENV: 'development' | 'test' | 'production';
};

@Controller('auth')
export class StorefrontAuthController {
  private readonly _logger = new Logger(StorefrontAuthController.name);

  constructor(
    private readonly _authGrpcClient: AuthGrpcClient,
    private readonly _usersGrpcClient: UsersGrpcClient,
    private readonly _sessionStore: SessionStore,
    private readonly _sessionCookie: SessionCookieService,
    private readonly _config: ConfigService<GatewayEnv, true>,
  ) {}

  @Get('me')
  @UseGuards(SessionAuthGuard, FreshAccessTokenGuard, RolesGuard)
  @RequireRoles(Role.CUSTOMER)
  @Header('Cache-Control', 'private, no-store')
  me(
    @CurrentPrincipal()
    principal: AuthenticatedPrincipal,
  ): AuthMeResponse {
    return {
      id: principal.userId,
      authenticated: true,
    };
  }

  @Get('login')
  async login(@Res() response: Response): Promise<void> {
    let result: Awaited<ReturnType<AuthGrpcClient['startLogin']>>;

    try {
      result = await this._authGrpcClient.startLogin(
        AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT,
      );
    } catch (error) {
      this._redirectToLoginWithError(response, error);

      return;
    }

    response.cookie('storefront_oauth_state', result.state, {
      httpOnly: true,
      secure:
        this._config.getOrThrow('NODE_ENV', {
          infer: true,
        }) === 'production',
      sameSite: 'lax',
      path: '/api/auth/callback',
      maxAge: 5 * 60 * 1000,
    });

    response.redirect(302, result.authorizationUrl);
  }

  /**
   * @description
   * 1. Read the temporary OAuth cookie.
   * 2. Clear the temporary cookie. Options must match those used when setting it.
   * 3. Verify browser-to-OAuth transaction binding. At this point The user may have canceled login in Keycloak.
   * 4. Complete OAuth in our Auth Service.
   * 5. Ensure that the business user exists.
   * 6. Bound the session by refresh token expiry.
   * 7. Create the server-side session.
   * 8. Send ONLY the random session ID to the browser.
   * 9. Redirect to our trusted Admin Angular app.
   * */
  @Get('callback')
  async callback(
    @Req() request: Request,
    @Res() response: Response,
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Query('error') oauthError: unknown,
  ): Promise<void> {
    try {
      await this._completeCallback(request, response, code, state, oauthError);
    } catch (error) {
      this._redirectToLoginWithError(response, error);
    }
  }

  private async _completeCallback(
    request: Request,
    response: Response,
    code: unknown,
    state: unknown,
    oauthError: unknown,
  ): Promise<void> {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Referrer-Policy', 'no-referrer');

    const cookieState = request.cookies?.storefront_oauth_state;

    response.clearCookie('storefront_oauth_state', {
      httpOnly: true,
      secure:
        this._config.getOrThrow('NODE_ENV', {
          infer: true,
        }) === 'production',
      sameSite: 'lax',
      path: '/api/auth/callback',
    });

    if (!isValidOAuthState(state, cookieState)) {
      throw new BadRequestException('Invalid OAuth state');
    }

    if (typeof oauthError === 'string') {
      response.redirect(303, this._loginUrl('cancelled'));

      return;
    }

    if (typeof code !== 'string' || !code.trim() || code.length > 4096) {
      throw new BadRequestException('Invalid authorization code');
    }

    let authentication: Awaited<
      ReturnType<AuthGrpcClient['completeAuthentication']>
    >;

    try {
      authentication = await this._authGrpcClient.completeAuthentication({
        application:
          AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT,
        code,
        state,
      });
    } catch (error) {
      const grpcCode = (error as { code?: unknown } | null)?.code;

      if (grpcCode === status.PERMISSION_DENIED) {
        throw new ForbiddenException('Storefront access denied');
      }

      if (
        grpcCode === status.UNAUTHENTICATED ||
        grpcCode === status.FAILED_PRECONDITION
      ) {
        throw new UnauthorizedException('Authentication failed');
      }

      if (grpcCode === status.INVALID_ARGUMENT) {
        throw new BadRequestException('Invalid authentication request');
      }

      if (
        grpcCode === status.UNAVAILABLE ||
        grpcCode === status.DEADLINE_EXCEEDED
      ) {
        throw new ServiceUnavailableException(
          'Authentication service unavailable',
        );
      }

      throw new BadGatewayException('Could not complete authentication');
    }

    let userId: string;

    try {
      const result = await this._usersGrpcClient.ensureUser(
        authentication.identityId,
        authentication.accessToken,
      );

      if (!result.user?.id) {
        throw new Error('No user returned');
      }

      userId = result.user.id;
    } catch (error) {
      if (
        (error as { code?: unknown } | null)?.code ===
        status.FAILED_PRECONDITION
      ) {
        throw new ForbiddenException('Account is disabled');
      }

      throw new BadGatewayException('Could not resolve customer profile');
    }

    if (authentication.refreshExpiresIn <= 0) {
      throw new UnauthorizedException('No usable refresh token lifetime');
    }

    const ttlSeconds = 7 * 24 * 60 * 60;
    const now = Date.now();
    const roles = parseSessionRoles(authentication.roles);

    const sessionId = await this._sessionStore.create(
      {
        userId,
        roles,
        identityId: authentication.identityId,
        accessToken: authentication.accessToken,
        refreshToken: authentication.refreshToken,
        idToken: authentication.idToken,
        accessExpiresAt: now + authentication.accessExpiresIn * 1000,
        refreshExpiresAt: now + authentication.refreshExpiresIn * 1000,
      },
      authentication.refreshExpiresIn,
    );

    this._sessionCookie.set(response, sessionId, ttlSeconds);

    response.redirect(
      303,
      this._config.getOrThrow<string>('FE_STOREFRONT_URL', { infer: true }),
    );
  }

  private _loginUrl(error: string): string {
    return new URL(
      `/login?error=${error}`,
      this._config.getOrThrow<string>('FE_STOREFRONT_URL', { infer: true }),
    ).toString();
  }

  private _redirectToLoginWithError(response: Response, error: unknown): void {
    const httpStatus = error instanceof HttpException ? error.getStatus() : 500;

    if (httpStatus >= 500) {
      this._logger.error('Login failed', error);
    }

    let code: string;

    if (httpStatus === 403) code = 'access_denied';
    else if (httpStatus >= 500) code = 'unavailable';
    else code = 'failed';

    response.redirect(303, this._loginUrl(code));
  }
}
