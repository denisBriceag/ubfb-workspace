import { z } from 'zod';

export const usersDatabaseEnvSchema = z.object({
  USERS_DB_HOST: z.string().min(1),
  USERS_DB_PORT: z.coerce.number().int().min(1).max(65535),
  USERS_DB_NAME: z.string().min(1),
  USERS_DB_USER: z.string().min(1),
  USERS_DB_PASSWORD: z.string().min(1),
});

export const usersEnvSchema = usersDatabaseEnvSchema.extend({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  USERS_GRPC_HOST: z.string().min(1),
  USERS_GRPC_PORT: z.coerce.number().int().min(1).max(65535),
});

export type UsersEnv = z.infer<typeof usersEnvSchema>;
