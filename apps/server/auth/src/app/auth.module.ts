import { join } from 'node:path';

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { authEnvSchema } from '../env';
import { OAuthController } from './oauth/oauth.controller';
import { OAuthService } from './oauth/oauth.service';
import { OAuthStateStore } from './oauth/oauth-state.store';
import { OidcProvider } from './oauth/oidic-provider.service';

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
  providers: [OAuthService, OAuthStateStore, OidcProvider],
})
export class AuthModule {}
