import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';

import { grpcProtoPath } from '@ubfb-workspace/grpc-contracts';
import { ServiceIdentityModule } from '@ubfb-workspace/service-identity';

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
            protoPath: grpcProtoPath('auth'),
            url: config.getOrThrow('AUTH_GRPC_URL', { infer: true }),
          },
        }),
      },
    ]),
    ServiceIdentityModule,
  ],
  providers: [AuthGrpcClient],
  exports: [AuthGrpcClient],
})
export class AuthGrpcModule {}
