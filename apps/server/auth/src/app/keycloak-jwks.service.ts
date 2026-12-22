import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { createRemoteJWKSet } from 'jose';

@Injectable()
export class KeycloakJwks {
  readonly issuer: string;
  readonly keys: ReturnType<typeof createRemoteJWKSet>;

  constructor(config: ConfigService) {
    const baseUrl = config
      .getOrThrow<string>('KEYCLOAK_BASE_URL')
      .replace(/\/+$/, '');
    const realm = config.getOrThrow<string>('KEYCLOAK_REALM');

    this.issuer = `${baseUrl}/realms/${encodeURIComponent(realm)}`;
    this.keys = createRemoteJWKSet(
      new URL(`${this.issuer}/protocol/openid-connect/certs`),
      { timeoutDuration: 5_000 },
    );
  }
}
