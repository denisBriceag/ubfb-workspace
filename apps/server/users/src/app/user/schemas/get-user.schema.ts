import { z } from 'zod';

export const getUserSchema = z.object({
  id: z.uuid(),
});

export const getUserByIdentitySchema = z.object({
  identityId: z.string().min(1).max(255),
});
