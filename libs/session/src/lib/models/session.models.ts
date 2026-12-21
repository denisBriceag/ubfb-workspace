import { z } from 'zod';
import type { Request } from 'express';

import { Role } from '@ubfb-workspace/contracts/auth';

export type SessionScope = 'admin' | 'storefront';

export interface SessionOptions {
  scope: SessionScope;
  cookieName: string;
  ttlSeconds: number;
}

export interface AuthenticatedPrincipal {
  userId: string;
  identityId: string;
  roles: readonly Role[];
  accessExpiresAt: number;
}

export type AuthenticatedRequest = Request & {
  auth?: AuthenticatedPrincipal;
};

export const SESSION_OPTIONS = Symbol('SESSION_OPTIONS');

export const sessionPrincipalSchema = z.object({
  userId: z.uuid(),
  identityId: z.string().min(1).max(255),
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  idToken: z.string().min(1),
  accessExpiresAt: z.number().int().positive(),
  refreshExpiresAt: z.number().int().positive(),
  roles: z.array(z.enum(Role)),
});

export const sessionRecordSchema = sessionPrincipalSchema.extend({
  createdAt: z.iso.datetime()
});

export const sessionRefreshPatchSchema = sessionPrincipalSchema.pick({
  accessToken: true,
  refreshToken: true,
  accessExpiresAt: true,
  refreshExpiresAt: true,
  roles: true,
});

export type SessionPrincipal = z.infer<typeof sessionPrincipalSchema>;

export type SessionRecord = z.infer<typeof sessionRecordSchema>;

export type SessionRefreshPatch = z.infer<typeof sessionRefreshPatchSchema>;

