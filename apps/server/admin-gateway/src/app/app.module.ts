import { join } from 'node:path';

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';

import { UsersGrpcModule } from '@ubfb-workspace/users-client';
import { AuthGrpcModule } from '@ubfb-workspace/auth-client';
import { SessionAuthGuard, SessionModule } from '@ubfb-workspace/session';
import { AUTH_REFRESH_APPLICATION, AuthenticatedSessionService, FreshAccessTokenGuard } from '@ubfb-workspace/auth-session';
import { AuthenticationApplication } from '@ubfb-workspace/grpc-contracts/auth';

import { adminGatewayEnvSchema } from '../env';
import { UsersController } from './users/users.controller';
import { HealthController } from './health/health.controller';
import { AdminAuthController } from './auth/auth.controller';
import { AdminStaffGuard } from './auth/guards/admin-staff.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: join(
        process.cwd(),
        'apps',
        'server',
        'admin-gateway',
        '.env',
      ),
      validationSchema: adminGatewayEnvSchema,
      skipProcessEnv: true,
      cache: true,
    }),
    SessionModule.register({
      scope: 'admin',
      cookieName: 'admin_sid',
      ttlSeconds: 8 * 60 * 60,
    }),
    UsersGrpcModule,
    AuthGrpcModule,
  ],
  providers: [
    {
      provide: AUTH_REFRESH_APPLICATION,
      useValue:
      AuthenticationApplication
        .AUTHENTICATION_APPLICATION_ADMIN,
    },
    {
      provide: APP_GUARD,
      useClass: SessionAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: FreshAccessTokenGuard,
    },
    {
      provide: APP_GUARD,
      useClass: AdminStaffGuard,
    },
    AuthenticatedSessionService,
  ],
  controllers: [HealthController, UsersController, AdminAuthController],
})
export class AppModule {}
