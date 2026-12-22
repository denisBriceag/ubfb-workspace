import { join } from 'node:path';

import { APP_GUARD } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { authEnvSchema } from '../env';
import { KeycloakJwks } from './keycloak-jwks.service';
import { OAuthController } from './oauth/oauth.controller';
import { OAuthService } from './oauth/oauth.service';
import { OAuthStateStore } from './oauth/oauth-state.store';
import { OidcProvider } from './oauth/oidic-provider.service';
import { AuthRpcTokenVerifier } from './grpc-security/auth-rpc-token-verifier.service';
import { AuthRpcGuard } from './grpc-security/auth-rpc.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: join(process.cwd(), 'apps', 'server', 'auth', '.env'),
      validationSchema: authEnvSchema,
      skipProcessEnv: true,
      cache: true,
    }),
  ],
  controllers: [OAuthController],
  providers: [
    OAuthService,
    OAuthStateStore,
    KeycloakJwks,
    OidcProvider,
    AuthRpcTokenVerifier,
    {
      provide: APP_GUARD,
      useClass: AuthRpcGuard,
    },
  ],
})
export class AuthModule {}
