import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import {
  getAdminOverviewService,
  listAdminUsersService,
  listCommunityReportsService,
  listVoiceRoomReportsService,
  resolveCommunityReportService,
  resolveVoiceRoomReportService,
  updateUserRoleService,
  updateUserStatusService,
} from "./admin.service";

export const getAdminOverview = asyncHandler(async (_req: Request, res: Response) => {
  const overview = await getAdminOverviewService();
  ApiResponse.sendSuccess(res, 200, "Admin overview fetched", overview);
});

export const listAdminUsers = asyncHandler(async (req: Request, res: Response) => {
  const result = await listAdminUsersService(req.query as never);
  ApiResponse.sendSuccess(res, 200, "Users fetched", result.items, result.meta);
});

export const updateUserStatus = asyncHandler(async (req: Request, res: Response) => {
  const user = await updateUserStatusService(String(req.params.userId), req.body.status);
  ApiResponse.sendSuccess(res, 200, "User status updated", user);
});

export const updateUserRole = asyncHandler(async (req: Request, res: Response) => {
  const user = await updateUserRoleService(String(req.params.userId), req.body.role);
  ApiResponse.sendSuccess(res, 200, "User role updated", user);
});

export const listCommunityReports = asyncHandler(async (req: Request, res: Response) => {
  const result = await listCommunityReportsService(req.query as never);
  ApiResponse.sendSuccess(res, 200, "Community reports fetched", result.items, result.meta);
});

export const resolveCommunityReport = asyncHandler(async (req: Request, res: Response) => {
  const report = await resolveCommunityReportService(String(req.params.reportId), req.body);
  ApiResponse.sendSuccess(res, 200, "Community report updated", report);
});

export const listVoiceRoomReports = asyncHandler(async (req: Request, res: Response) => {
  const result = await listVoiceRoomReportsService(req.query as never);
  ApiResponse.sendSuccess(res, 200, "Voice room reports fetched", result.items, result.meta);
});

export const resolveVoiceRoomReport = asyncHandler(async (req: Request, res: Response) => {
  const report = await resolveVoiceRoomReportService(String(req.params.reportId), req.body);
  ApiResponse.sendSuccess(res, 200, "Voice room report updated", report);
});
