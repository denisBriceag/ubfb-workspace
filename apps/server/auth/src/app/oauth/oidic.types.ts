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

export interface RefreshedAuthentication {
  accessToken: string;
  refreshToken: string;
  accessExpiresIn: number;
  refreshExpiresIn: number;
  roles: string[];
}
