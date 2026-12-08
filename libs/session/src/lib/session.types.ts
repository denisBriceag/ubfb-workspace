import { z } from 'zod';

export type SessionScope = 'admin' | 'storefront';

export interface SessionOptions {
  scope: SessionScope;
  cookieName: string;
  ttlSeconds: number;
}

export const SESSION_OPTIONS = Symbol('SESSION_OPTIONS');

export const sessionPrincipalSchema = z.object({
  userId: z.uuid(),
  identityId: z.string().min(1).max(255),
});

export const sessionRecordSchema = sessionPrincipalSchema.extend({
  createdAt: z.iso.datetime()
});

export type SessionPrincipal = z.infer<typeof sessionPrincipalSchema>;

export type SessionRecord = z.infer<typeof sessionRecordSchema>;
