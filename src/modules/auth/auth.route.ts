import { Router } from "express";
import { ROLES } from "../../config/constants";
import { authGuard } from "../../middleware/auth.middleware";
import { permission } from "../../middleware/permission.middleware";
import { rateLimiter } from "../../middleware/rateLimiter.middleware";
import { validateRequest } from "../../middleware/validateRequest.middleware";
import { getClientIp } from "../../utils/ipUtils";
import {
  changePassword,
  deleteAccount,
  forgotPassword,
  login,
  logout,
  refreshToken,
  register,
  resetPassword,
  socialLogin,
  verifyResetOtp,
} from "./auth.controller";
import {
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
  socialLoginSchema,
  verifyResetOtpSchema,
} from "./auth.validation";

const router = Router();

const authIpLimiter = rateLimiter(15, 30, "Too many auth requests. Try again later.", "auth:ip:");
const loginIdentifierLimiter = rateLimiter(
  15,
  10,
  "Too many login attempts for this account. Try again later.",
  "auth:login:",
  (req) => `${getClientIp(req)}:${String(req.body?.identifier || "").toLowerCase()}`,
);
const otpTargetLimiter = rateLimiter(
  15,
  10,
  "Too many OTP requests. Please try again later.",
  "auth:otp:",
  (req) => `${getClientIp(req)}:${String(req.body?.email || "").toLowerCase()}`,
);

// Public: Register, Login, Social Login, Refresh Token
router.post("/register", authIpLimiter, validateRequest(registerSchema), register);
router.post("/login", authIpLimiter, loginIdentifierLimiter, validateRequest(loginSchema), login);
router.post("/social-login", authIpLimiter, validateRequest(socialLoginSchema), socialLogin);
router.post("/refresh-token", authIpLimiter, validateRequest(refreshTokenSchema), refreshToken);

// Public: Forgot password flow
router.post("/forgot-password", otpTargetLimiter, validateRequest(forgotPasswordSchema), forgotPassword);
router.post("/verify-reset-otp", otpTargetLimiter, validateRequest(verifyResetOtpSchema), verifyResetOtp);
router.post("/reset-password/:token", authIpLimiter, validateRequest(resetPasswordSchema), resetPassword);

// Authenticated (User + Admin): Change password, Logout (?all=true for all devices), Delete account (:id)
router.post(
  "/change-password",
  authGuard,
  permission([ROLES.USER, ROLES.ADMIN]),
  validateRequest(changePasswordSchema),
  changePassword,
);
router.post("/logout", authGuard, permission([ROLES.USER, ROLES.ADMIN]), logout);
router.delete(
  "/account-delete/:id",
  authGuard,
  permission([ROLES.USER, ROLES.ADMIN]),
  validateRequest(deleteAccountSchema),
  deleteAccount,
);

export const authRoute = router;
