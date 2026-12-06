import { join } from 'node:path';

import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type {
  AsyncMicroserviceOptions} from '@nestjs/microservices';
import {
  GrpcExceptionFilter,
} from '@nestjs/microservices';
import { Transport } from '@nestjs/microservices';

import { AuthModule } from './app/auth.module';
import type { AuthEnv } from './env';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<AsyncMicroserviceOptions>(
    AuthModule,
    {
      inject: [ConfigService],
      useFactory: (config: ConfigService<AuthEnv, true>) => ({
        transport: Transport.GRPC,
        options: {
          package: 'auth',
          protoPath: join(
            process.cwd(),
            'libs',
            'contracts',
            'proto',
            'auth.proto',
          ),

          url: `${config.getOrThrow('AUTH_GRPC_HOST', {
            infer: true,
          })}:${config.getOrThrow('AUTH_GRPC_PORT', {
            infer: true,
          })}`,
        },
      }),
    },
  );

  app.useGlobalFilters(new GrpcExceptionFilter());

  app.enableShutdownHooks();

  await app.listen();
}

void bootstrap();
