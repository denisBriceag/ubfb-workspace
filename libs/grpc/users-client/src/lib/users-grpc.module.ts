import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { ClientsModule, Transport } from '@nestjs/microservices';
import { grpcProtoPath } from '@ubfb-workspace/grpc-contracts';
import { ServiceIdentityModule } from '@ubfb-workspace/service-identity';

import { USERS_GRPC_CLIENT } from './users-grpc.const';
import { UsersGrpcClient } from './users-grpc.client';

type UsersGrpcConfig = {
  USERS_GRPC_URL: string;
};

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: USERS_GRPC_CLIENT,
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService<UsersGrpcConfig, true>) => ({
          transport: Transport.GRPC,
          options: {
            package: 'users',
            protoPath: grpcProtoPath('users'),
            url: config.getOrThrow('USERS_GRPC_URL', {
              infer: true,
            }),
            loader: {
              longs: Number,
            },
          },
        }),
      },
    ]),
    ServiceIdentityModule,
  ],
  providers: [UsersGrpcClient],
  exports: [UsersGrpcClient],
})
export class UsersGrpcModule {}
