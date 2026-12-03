import { z } from "zod/v4";

const authUserSchema = z.object({
  id: z.string(),
  email: z.email().nullable(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  profileImageUrl: z.string().nullable(),
});
export type AuthUser = z.infer<typeof authUserSchema>;
export const GetCurrentAuthUserResponse = z.object({ user: authUserSchema.nullable() });
export const ExchangeMobileAuthorizationCodeBody = z.object({
  code: z.string().min(1),
  code_verifier: z.string().min(1),
  redirect_uri: z.url(),
  state: z.string().min(1),
  nonce: z.string().min(1).optional(),
});
export const ExchangeMobileAuthorizationCodeResponse = z.object({ token: z.string() });
export const LogoutMobileSessionResponse = z.object({ success: z.boolean() });
