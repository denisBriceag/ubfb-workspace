import { errors } from 'jose';

const JWKS_UNAVAILABLE_CODES = new Set([
  'ERR_JWKS_TIMEOUT',
  'ERR_JWKS_INVALID',
  'ERR_JOSE_GENERIC',
]);

export const isJwksUnavailable = (error: unknown): boolean =>
  error instanceof errors.JOSEError && JWKS_UNAVAILABLE_CODES.has(error.code);
