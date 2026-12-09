import { join } from 'node:path';

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { UsersGrpcModule } from '@ubfb-workspace/users-client';
import { AuthGrpcModule } from '@ubfb-workspace/auth-client';
import { SessionModule } from '@ubfb-workspace/session';

import { adminGatewayEnvSchema } from '../env';
import { UsersController } from './users/users.controller';
import { HealthController } from './health/health.controller';
import { AdminAuthController } from './auth/auth.controller';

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
  controllers: [HealthController, UsersController, AdminAuthController],
})
export class AppModule {}
