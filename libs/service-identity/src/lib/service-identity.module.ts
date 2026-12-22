import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { ServiceAccessTokenProvider } from './service-access-token.provider';

@Module({
  imports: [ConfigModule],
  providers: [ServiceAccessTokenProvider],
  exports: [ServiceAccessTokenProvider],
})
export class ServiceIdentityModule {}
