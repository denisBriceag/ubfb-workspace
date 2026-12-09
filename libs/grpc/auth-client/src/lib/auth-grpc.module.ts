import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { ClientsModule, Transport } from '@nestjs/microservices';

import { join } from 'node:path';

import { AuthGrpcClient } from './auth-grpc.client';
import { AUTH_GRPC_CLIENT } from './auth-grpc.const';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: AUTH_GRPC_CLIENT,
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (
          config: ConfigService<{ AUTH_GRPC_URL: string }, true>,
        ) => ({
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
            url: config.getOrThrow('AUTH_GRPC_URL', { infer: true }),
          },
        }),
      },
    ]),
  ],
  providers: [AuthGrpcClient],
  exports: [AuthGrpcClient],
})
export class AuthGrpcModule {}
