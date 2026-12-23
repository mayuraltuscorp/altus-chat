import { z } from "zod";

export const usernameSchema = z
  .string()
  .min(3)
  .max(30)
  .regex(/^[a-z0-9_]+$/, "Lowercase letters, numbers and underscores only");

export const signUpSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(72),
  username: usernameSchema,
  fullName: z.string().min(1).max(100),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const phoneSignInSchema = z.object({
  phone: z.string().regex(/^\+[1-9]\d{6,14}$/, "Use E.164 format, e.g. +14155552671"),
});
export type PhoneSignInInput = z.infer<typeof phoneSignInSchema>;

export const otpVerifySchema = z.object({
  phone: z.string(),
  code: z.string().length(6),
});
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;
