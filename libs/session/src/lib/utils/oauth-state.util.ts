import { timingSafeEqual } from 'node:crypto';

const STATE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function isValidOAuthState(
  queryState: unknown,
  cookieState: unknown,
): queryState is string {
  if (typeof queryState !== 'string' || typeof cookieState !== 'string') {
    return false;
  }

  if (!STATE_PATTERN.test(queryState) || !STATE_PATTERN.test(cookieState)) {
    return false;
  }

  return timingSafeEqual(
    Buffer.from(queryState, 'ascii'),
    Buffer.from(cookieState, 'ascii'),
  );
}
