export class OidcExchangeError extends Error {}

export class OidcVerificationError extends Error {}

export class OidcExchangeRejectedError extends OidcExchangeError {}

export class OidcProviderUnavailableError extends OidcExchangeError {}

export class RefreshTokenRejectedError extends Error {
  constructor() {
    super('Refresh token was rejected');
    this.name = 'RefreshTokenRejectedError';
  }
}

export class InvalidRefreshResponseError extends Error {
  constructor() {
    super('Invalid Keycloak refresh response');
    this.name = 'InvalidRefreshResponseError';
  }
}
