import { SetMetadata } from '@nestjs/common';

export const AuthRpcPermission = {
  LOGIN_START: 'auth.login.start',
  LOGIN_COMPLETE: 'auth.login.complete',
  TOKEN_REFRESH: 'auth.token.refresh',
} as const;

export type AuthRpcPermission =
  (typeof AuthRpcPermission)[keyof typeof AuthRpcPermission];

export const RequireAuthRpcPermission = (
  permission: AuthRpcPermission,
): MethodDecorator => SetMetadata(AUTH_RPC_PERMISSION_KEY, permission);

export const AUTH_RPC_PERMISSION_KEY = 'ubfb:auth:rpc-permission';
