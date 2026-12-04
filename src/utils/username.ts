import CustomError from "../helpers/CustomError";
import { ERROR_CODES } from "../config/constants";
import { userModel } from "../modules/user/user.models";

/** 3–30 of a-z 0-9 . _ ; no leading/trailing dot, no "..". */
export const USERNAME_REGEX = /^(?!\.)(?!.*\.\.)[a-z0-9._]{3,30}(?<!\.)$/;

export const USERNAME_RULES =
  "3-30 characters: lowercase letters, numbers, dot and underscore (no dot at the start or end, no '..')";

const RESERVED = new Set([
  "admin",
  "administrator",
  "ibadah",
  "ibadha",
  "support",
  "help",
  "root",
  "system",
  "moderator",
  "official",
  "me",
  "user",
  "users",
  "search",
  "null",
  "undefined",
]);

export const normalizeUsername = (raw: string): string =>
  raw.trim().replace(/^@/, "").toLowerCase();

/** Why [username] cannot be used (format/reserved), or null if it can. */
export const usernameFormatProblem = (username: string): string | null => {
  if (!USERNAME_REGEX.test(username)) return `Username must be ${USERNAME_RULES}`;
  if (RESERVED.has(username)) return "This username is reserved";
  return null;
};

export const isUsernameTaken = async (
  username: string,
  exceptUserId?: string,
): Promise<boolean> => {
  const filter: Record<string, unknown> = { username };
  if (exceptUserId) filter._id = { $ne: exceptUserId };
  return Boolean(await userModel.exists(filter));
};

/** Throws 400/409 unless [username] is valid and free for [userId]. */
export const assertUsernameAvailable = async (
  username: string,
  userId?: string,
): Promise<void> => {
  const problem = usernameFormatProblem(username);
  if (problem) {
    throw new CustomError(400, problem, ERROR_CODES.VALIDATION_ERROR, [
      { field: "username", message: problem },
    ]);
  }
  if (await isUsernameTaken(username, userId)) {
    throw new CustomError(409, "This username is already taken", ERROR_CODES.CONFLICT, [
      { field: "username", message: "This username is already taken" },
    ]);
  }
};

/** A free username derived from [base] (an email local part or a name). */
export const generateUsername = async (base: string): Promise<string> => {
  let stem = normalizeUsername(base)
    .replace(/[^a-z0-9._]/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 24);
  if (stem.length < 3) stem = `user${stem}`;
  if (!usernameFormatProblem(stem) && !(await isUsernameTaken(stem))) return stem;
  for (let i = 0; i < 8; i++) {
    const candidate = `${stem}${Math.floor(1000 + Math.random() * 9000)}`.slice(0, 30);
    if (!usernameFormatProblem(candidate) && !(await isUsernameTaken(candidate))) {
      return candidate;
    }
  }
  return `user${Date.now().toString(36)}`;
};

/** Mongo duplicate-key error on the username index (a race between checks). */
export const isUsernameDuplicateError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  (error as { code?: number }).code === 11000 &&
  JSON.stringify((error as { keyPattern?: unknown }).keyPattern ?? {}).includes("username");
