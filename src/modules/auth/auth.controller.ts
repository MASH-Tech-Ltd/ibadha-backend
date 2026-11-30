import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import { authService } from "./auth.service";

// Register a new user
export const register = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.register(req.body);
  ApiResponse.sendSuccess(res, 201, "User registered successfully", { user });
});

// Login with email or phone + password
export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.login(req.body);
  ApiResponse.sendSuccess(res, 200, "Login successful", result);
});

// Social login via Firebase idToken (Google / Facebook / Apple)
export const socialLogin = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.socialLogin(req.body);
  ApiResponse.sendSuccess(res, 200, "Social login successful", result);
});

// Rotate refresh token and issue new access + refresh tokens
export const refreshToken = asyncHandler(async (req: Request, res: Response) => {
  const tokens = await authService.refreshToken(req.body.refreshToken);
  ApiResponse.sendSuccess(res, 200, "Token refreshed successfully", tokens);
});

// Send password reset OTP to email
export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.forgotPassword(req.body.email);
  ApiResponse.sendSuccess(
    res,
    200,
    "If an account with that email exists, a password reset OTP has been sent.",
  );
});

// Verify password reset OTP and issue reset token
export const verifyResetOtp = asyncHandler(async (req: Request, res: Response) => {
  const data = await authService.verifyResetOtp(req.body.email, req.body.otp);
  ApiResponse.sendSuccess(res, 200, "OTP verified", data);
});

// Reset password using :token param
export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.resetPassword(String(req.params.token), req.body.newPassword);
  ApiResponse.sendSuccess(res, 200, "Password reset successfully");
});

// Change password while logged in
export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.changePassword(
    req.user!._id.toString(),
    req.body.currentPassword,
    req.body.newPassword,
  );
  ApiResponse.sendSuccess(res, 200, "Password changed successfully");
});

// Logout current device (or all devices when ?all=true or body.all=true)
export const logout = asyncHandler(async (req: Request, res: Response) => {
  const logoutAll = req.query.all === "true" || req.body?.all === true;
  if (logoutAll) {
    await authService.logoutAll(req.user!._id.toString());
    ApiResponse.sendSuccess(res, 200, "Logged out from all devices successfully");
    return;
  }

  const refreshTokenHeader = req.headers["x-refresh-token"] as string | undefined;
  await authService.logout(
    req.user!._id.toString(),
    req.body?.refreshToken || refreshTokenHeader,
  );
  ApiResponse.sendSuccess(res, 200, "Logged out successfully");
});

// Soft-delete account by :id (own ID for User; any ID for Admin without password; 7-day TTL)
export const deleteAccount = asyncHandler(async (req: Request, res: Response) => {
  await authService.deleteAccount(
    String(req.params.id),
    { userId: req.user!._id.toString(), role: req.user!.role },
    req.body ?? {},
  );
  ApiResponse.sendSuccess(
    res,
    200,
    "Account scheduled for deletion in 7 days.",
  );
});
