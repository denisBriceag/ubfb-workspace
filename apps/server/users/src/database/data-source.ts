import { join } from 'node:path';

import { config } from 'dotenv';
import { DataSource } from 'typeorm';

import { usersDatabaseEnvSchema } from '../env';
import { createUsersDatabaseOptions } from './users-database.options';

// Used only by the TypeORM CLI (run from the workspace root).
config({
  path: join(process.cwd(), 'apps', 'server', 'users', '.env'),
  quiet: true,
});

const env = usersDatabaseEnvSchema.parse(process.env);

export default new DataSource(
  createUsersDatabaseOptions({
    host: env.USERS_DB_HOST,
    port: env.USERS_DB_PORT,
    username: env.USERS_DB_USER,
    password: env.USERS_DB_PASSWORD,
    database: env.USERS_DB_NAME,
  }),
);
