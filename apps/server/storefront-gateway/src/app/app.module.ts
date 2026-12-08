import { join } from 'node:path';

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { storefrontGatewayEnvSchema } from '../env';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersGrpcModule } from '@ubfb-workspace/users-client';
import { UsersController } from './users/users.controller';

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
    UsersGrpcModule,
  ],
  controllers: [AppController, UsersController],
  providers: [AppService],
})
export class AppModule {}
