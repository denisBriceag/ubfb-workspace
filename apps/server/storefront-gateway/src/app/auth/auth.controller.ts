import { Controller, Get, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AuthenticationApplication } from '@ubfb-workspace/contracts/grpc/auth';
import { AuthGrpcClient } from '@ubfb-workspace/auth-client';

import type { Response } from 'express';

type GatewayEnv = {
  NODE_ENV: 'development' | 'test' | 'production';
};

@Controller('auth')
export class StorefrontAuthController {
  constructor(
    private readonly _authGrpcClient: AuthGrpcClient,
    private readonly _config: ConfigService<GatewayEnv, true>,
  ) {}

  @Get('login')
  async login(@Res() response: Response): Promise<void> {
    const result = await this._authGrpcClient.startLogin(
      AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT,
    );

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
}
