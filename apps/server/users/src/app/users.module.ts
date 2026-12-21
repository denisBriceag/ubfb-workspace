import { join } from 'node:path';

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';

import { usersEnvSchema } from '../env';
import { UsersController } from './user/users.controller';
import { UsersService } from './user/users.service';
import { UserRepository } from './user/user.repository';
import { UserEntity } from './user/user.entity';
import { DatabaseModule } from '../database/database.module';
import { GrpcTokenVerifier } from './auth/grpc-token-verifier.service';
import { GrpcCallerGuard } from './auth/guards/grpc-caller.guard';
import { EnsureSelfGuard } from './auth/guards/ensure-self.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: join(process.cwd(), 'apps', 'server', 'users', '.env'),
      validationSchema: usersEnvSchema,
      skipProcessEnv: true,
      cache: true,
    }),
    DatabaseModule,
    TypeOrmModule.forFeature([UserEntity]),
  ],
  controllers: [UsersController],
  providers: [
    UsersService,
    UserRepository,
    GrpcTokenVerifier,
    EnsureSelfGuard,
    {
      provide: APP_GUARD,
      useClass: GrpcCallerGuard,
    },
  ],
})
export class UsersModule {}
