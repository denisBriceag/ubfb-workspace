export interface VerifiedAuthentication {
  identityId: string;
  email: string;
  emailVerified: boolean;
  roles: string[];
  accessToken: string;
  refreshToken: string;
  idToken: string;
  accessExpiresIn: number;
  refreshExpiresIn: number;
}

export class OidcExchangeError extends Error {}

export class OidcVerificationError extends Error {}

export class OidcExchangeRejectedError extends OidcExchangeError {}

export class OidcProviderUnavailableError extends OidcExchangeError {}
