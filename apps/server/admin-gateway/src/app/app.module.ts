import { join } from 'node:path';

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { UsersGrpcModule } from '@ubfb-workspace/users-client';
import { SessionModule } from '@ubfb-workspace/session';

import { adminGatewayEnvSchema } from '../env';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersController } from './users/users.controller';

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
  ],
  controllers: [AppController, UsersController],
  providers: [AppService],
})
export class AppModule {}
