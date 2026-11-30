import { z } from "zod";

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(64, "Password must be at most 64 characters")
  .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, "Password must contain at least 1 letter and 1 number");

const otpCodeSchema = z
  .string()
  .length(6, "OTP must be exactly 6 digits")
  .regex(/^\d{6}$/, "OTP must contain only digits");

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required").max(100),
    email: z.string().trim().email("Invalid email address").toLowerCase(),
    phone: z.string().trim().min(6, "Invalid phone number").max(20),
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: "You must accept the terms and conditions" }),
    }),
  })
  .strict()
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(3, "Email or phone is required"),
    password: z.string().min(1, "Password is required"),
    rememberMe: z.boolean().optional().default(false),
  })
  .strict();

export const socialLoginSchema = z
  .object({
    idToken: z.string().min(10, "Firebase idToken is required"),
    fullName: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export const refreshTokenSchema = z
  .object({
    refreshToken: z.string().min(10, "Refresh token is required"),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: z.string().trim().email("Invalid email address").toLowerCase(),
  })
  .strict();

export const verifyResetOtpSchema = z
  .object({
    email: z.string().trim().email("Invalid email address").toLowerCase(),
    otp: otpCodeSchema,
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const deleteAccountSchema = z
  .object({
    password: z.string().optional(),
    idToken: z.string().optional(),
  })
  .strict();
