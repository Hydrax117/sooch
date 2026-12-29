import { z } from 'zod';

export const signUpSchema = z.object({
  email: z.email(),
  password: z.string().min(12).max(128),
  displayName: z.string().trim().min(2).max(100),
});
export type SignUpDto = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.email(),
  // No min/max on sign-in: a password valid under old rules must still work.
  password: z.string().min(1),
});
export type SignInDto = z.infer<typeof signInSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});
export type RefreshTokenDto = z.infer<typeof refreshTokenSchema>;

export const revokeTokenSchema = z.object({
  refreshToken: z.string().min(1),
});
export type RevokeTokenDto = z.infer<typeof revokeTokenSchema>;
