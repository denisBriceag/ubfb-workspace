import { z } from 'zod';

export const AuthMeResponseSchema = z.object({
  id: z.string(),
  authenticated: z.literal(true),
});

export type AuthMeResponse = z.infer<typeof AuthMeResponseSchema>;
