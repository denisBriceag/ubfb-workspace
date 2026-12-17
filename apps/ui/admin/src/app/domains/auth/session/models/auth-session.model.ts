import type { AuthMeResponse } from '@ubfb-workspace/contracts/admin-api';

export type AuthStatus =
  | 'unknown'
  | 'loading'
  | 'authenticated'
  | 'anonymous'
  | 'forbidden'
  | 'unavailable';

export interface AuthSessionState {
  user: AuthMeResponse | null;
  status: AuthStatus;
}
