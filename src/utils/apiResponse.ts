import type { Response } from "express";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
}

class ApiResponse {
  static sendSuccess<T>(
    res: Response,
    statusCode: number,
    message: string,
    data: T | null = null,
    meta?: PaginationMeta | Record<string, unknown>,
  ): Response {
    const body: {
      success: true;
      message: string;
      data: T | null;
      meta?: PaginationMeta | Record<string, unknown>;
    } = {
      success: true,
      message,
      data,
    };

    if (meta !== undefined) {
      body.meta = meta;
    }

    return res.status(statusCode).json(body);
  }
}

export default ApiResponse;
