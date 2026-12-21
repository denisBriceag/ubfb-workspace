import { z } from 'zod';

export const storefrontGatewayEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  STOREFRONT_GATEWAY_PORT: z.coerce.number().int().min(1).max(65535),
  REDIS_HOST: z.string().min(1),
  REDIS_PORT: z.coerce.number().int().min(1).max(65535),
  AUTH_GRPC_URL: z.string().min(1),
  USERS_GRPC_URL: z.string().min(1),
  FE_STOREFRONT_URL: z.string(),
  CORS_METHODS: z.string(),
  KEYCLOAK_BASE_URL: z.url(),
  KEYCLOAK_REALM: z.string().min(1),
  S2S_CLIENT_ID: z.string().min(1),
  S2S_CLIENT_SECRET: z.string().min(1),
});

export type StorefrontGatewayEnv = z.infer<typeof storefrontGatewayEnvSchema>;
