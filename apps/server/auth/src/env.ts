import { z } from 'zod';

export const authEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  AUTH_GRPC_HOST: z.string().min(1),
  AUTH_GRPC_PORT: z.coerce.number().int().min(1).max(65535),
  AUTH_DB_HOST: z.string().min(1),
  AUTH_DB_PORT: z.coerce.number().int().min(1).max(65535),
  AUTH_DB_NAME: z.string().min(1),
  AUTH_DB_USER: z.string().min(1),
  AUTH_DB_PASSWORD: z.string().min(1),
  REDIS_HOST: z.string().min(1),
  REDIS_PORT: z.coerce.number().int().min(1).max(65535),
  KEYCLOAK_BASE_URL: z.url(),
  KEYCLOAK_REALM: z.string().min(1),
  OIDC_ADMIN_GATEWAY_CLIENT_ID: z.string().min(1),
  OIDC_ADMIN_GATEWAY_REDIRECT_URI: z.url(),
  OIDC_STOREFRONT_GATEWAY_CLIENT_ID: z.string().min(1),
  OIDC_STOREFRONT_GATEWAY_REDIRECT_URI: z.url(),
  OIDC_ADMIN_GATEWAY_CLIENT_SECRET: z.string().min(1),
  OIDC_STOREFRONT_GATEWAY_CLIENT_SECRET: z.string().min(1),
  OIDC_API_AUDIENCE: z.string().min(1),
});

export type AuthEnv = z.infer<typeof authEnvSchema>;
