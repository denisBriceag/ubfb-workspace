import type { DataSourceOptions } from 'typeorm';

import { UserEntity } from '../app/user/user.entity';
import { usersMigrations } from './migrations';

export interface UsersDatabaseConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
}

export function createUsersDatabaseOptions(
  config: UsersDatabaseConfig,
): DataSourceOptions {
  return {
    type: 'postgres',
    host: config.host,
    port: config.port,
    username: config.username,
    password: config.password,
    database: config.database,
    entities: [UserEntity],
    // Explicit class list (not a glob): the app is bundled by webpack,
    // so there are no migration files on disk at runtime.
    migrations: usersMigrations,
    synchronize: false,
  };
}
