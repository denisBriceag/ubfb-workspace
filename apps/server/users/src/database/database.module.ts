import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import type { UsersEnv } from '../env';
import { createUsersDatabaseOptions } from './users-database.options';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<UsersEnv, true>) =>
        createUsersDatabaseOptions({
          host: config.getOrThrow('USERS_DB_HOST', {
            infer: true,
          }),
          port: config.getOrThrow('USERS_DB_PORT', {
            infer: true,
          }),
          username: config.getOrThrow('USERS_DB_USER', {
            infer: true,
          }),
          password: config.getOrThrow('USERS_DB_PASSWORD', {
            infer: true,
          }),
          database: config.getOrThrow('USERS_DB_NAME', {
            infer: true,
          }),
        }),
    }),
  ],
})
export class DatabaseModule {}
