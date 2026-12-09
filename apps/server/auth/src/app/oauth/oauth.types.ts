export type OAuthApplication = 'admin' | 'storefront';

export type OAuthFlow = 'login';

export interface OAuthState {
  application: OAuthApplication;
  flow: OAuthFlow;
  codeVerifier: string;
  nonce: string;
  redirectUri: string;
  createdAt: string;
}

export interface StartOAuthInput {
  application: OAuthApplication;
  flow: OAuthFlow;
}

export interface StartOAuthResult {
  authorizationUrl: string;
  state: string;
}
