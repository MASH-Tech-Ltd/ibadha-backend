import { PaginationMeta } from "./apiResponse";

export const paginationHelper = (
  page?: string | number,
  limit?: string | number,
  defaultLimit = 20,
  maxLimit = 100,
) => {
  const currentPage = Math.max(Number(page) || 1, 1);
  const requestedLimit = Math.max(Number(limit) || defaultLimit, 1);
  const perPage = Math.min(requestedLimit, maxLimit);
  const skip = (currentPage - 1) * perPage;

  return {
    page: currentPage,
    limit: perPage,
    skip,
  };
};

export const buildPaginationMeta = (
  page: number,
  limit: number,
  total: number,
): PaginationMeta => {
  const totalPages = Math.max(Math.ceil(total / limit), 1);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
  };
};
