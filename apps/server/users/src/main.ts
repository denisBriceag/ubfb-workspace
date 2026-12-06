import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';

import { UsersModule } from './app/users.module';
import type { UsersEnv } from './env';
import type {
  AsyncMicroserviceOptions} from '@nestjs/microservices';
import {
  GrpcExceptionFilter,
} from '@nestjs/microservices';
import { Transport } from '@nestjs/microservices';
import { join } from 'node:path';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<AsyncMicroserviceOptions>(
    UsersModule,
    {
      inject: [ConfigService],
      useFactory: (config: ConfigService<UsersEnv, true>) => ({
        transport: Transport.GRPC,
        options: {
          package: 'users',
          protoPath: join(
            process.cwd(),
            'libs',
            'contracts',
            'proto',
            'users.proto',
          ),
          loader: {
            longs: Number,
          },
          url: `${config.getOrThrow('USERS_GRPC_HOST', { infer: true })}:${config.getOrThrow('USERS_GRPC_PORT', { infer: true })}`,
        },
      }),
    },
  );

  app.useGlobalFilters(new GrpcExceptionFilter());

  app.enableShutdownHooks();

  await app.listen();
}

void bootstrap();
