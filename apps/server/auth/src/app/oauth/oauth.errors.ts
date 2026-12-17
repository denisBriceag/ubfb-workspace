export class InvalidOAuthCallbackError extends Error {
  constructor() {
    super('Invalid OAuth callback parameters');
    this.name = 'InvalidOAuthCallbackError';
  }
}

export class OAuthStateInvalidError extends Error {
  constructor() {
    super('OAuth state is invalid or expired');
    this.name = 'OAuthStateInvalidError';
  }
}

export class OAuthAccessDeniedError extends Error {
  constructor() {
    super('Application access denied');
    this.name = 'OAuthAccessDeniedError';
  }
}
