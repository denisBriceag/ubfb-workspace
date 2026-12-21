import { join } from 'node:path';

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import {
  AUTH_REFRESH_APPLICATION,
  AuthenticatedSessionService,
  FreshAccessTokenGuard,
} from '@ubfb-workspace/auth-session';
import { UsersGrpcModule } from '@ubfb-workspace/users-client';
import { AuthGrpcModule } from '@ubfb-workspace/auth-client';
import { SessionModule } from '@ubfb-workspace/session';
import { AuthenticationApplication } from '@ubfb-workspace/grpc-contracts/auth';

import { storefrontGatewayEnvSchema } from '../env';
import { UsersController } from './users/users.controller';
import { HealthController } from './health/health.controller';
import { StorefrontAuthController } from './auth/auth.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: join(
        process.cwd(),
        'apps',
        'server',
        'storefront-gateway',
        '.env',
      ),
      validationSchema: storefrontGatewayEnvSchema,
      skipProcessEnv: true,
      cache: true,
    }),
    SessionModule.register({
      scope: 'storefront',
      cookieName: 'storefront_sid',
      ttlSeconds: 7 * 24 * 60 * 60,
    }),
    UsersGrpcModule,
    AuthGrpcModule,
  ],
  providers: [
    {
      provide: AUTH_REFRESH_APPLICATION,
      useValue: AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT,
    },
    AuthenticatedSessionService,
    FreshAccessTokenGuard,
  ],
  controllers: [HealthController, UsersController, StorefrontAuthController],
})
export class AppModule {}
