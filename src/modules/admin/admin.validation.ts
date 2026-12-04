import { z } from "zod";

const objectIdRegex = /^[a-f\d]{24}$/i;

export const userIdParamSchema = z.object({
  userId: z.string().regex(objectIdRegex, "Invalid userId"),
});

export const reportIdParamSchema = z.object({
  reportId: z.string().regex(objectIdRegex, "Invalid reportId"),
});

export const listAdminUsersQuerySchema = z.object({
  status: z.enum(["active", "suspended", "banned"]).optional(),
  role: z.enum(["user", "admin"]).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(["active", "suspended", "banned"]),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(["user", "admin"]),
});

export const listReportsQuerySchema = z.object({
  status: z.enum(["pending", "reviewed", "resolved"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const resolveReportSchema = z.object({
  status: z.enum(["reviewed", "resolved"]),
  removeTarget: z.boolean().default(false),
});
