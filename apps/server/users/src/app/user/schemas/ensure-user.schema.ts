import { z } from 'zod';

export const ensureUserSchema = z.object({
  identityId: z.string().min(1).max(255),
});

export type EnsureUserInput = z.infer<typeof ensureUserSchema>;
