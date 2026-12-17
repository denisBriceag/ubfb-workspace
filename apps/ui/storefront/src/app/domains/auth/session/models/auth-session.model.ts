import type { AuthMeResponse } from '@ubfb-workspace/contracts/auth';

export type SessionStatus =
  'unknown' | 'loading' | 'authenticated' | 'anonymous' | 'unavailable';

export interface SessionState {
  user: AuthMeResponse | null;
  status: SessionStatus;
}

export type ReturnDestination = '/checkout/confirm' | '/account/orders';

export function asReturnDestination(value: unknown): ReturnDestination | null {
  if (value === '/checkout/confirm' || value === '/account/orders') {
    return value;
  }

  return null;
}
