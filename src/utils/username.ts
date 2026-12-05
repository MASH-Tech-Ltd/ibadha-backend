import mongoose, { Schema } from "mongoose";
import { userModel } from "../modules/user/user.models";

interface ICounter {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 100000 },
  },
  { versionKey: false, collection: "counters" },
);

export const CounterModel =
  (mongoose.models.Counter as mongoose.Model<ICounter>) ||
  mongoose.model<ICounter>("Counter", counterSchema);

const USER_SERIAL_COUNTER_ID = "user_serial_id";
const USER_SERIAL_BASE = 100000;

export const normalizeUsername = (raw: string): string =>
  raw.trim().replace(/^@/, "").toLowerCase();

/** Generates the next serial 6-digit user ID (e.g. "100001", "100002", ...). */
export const generateNextUserSerialId = async (): Promise<string> => {
  await CounterModel.updateOne(
    { _id: USER_SERIAL_COUNTER_ID },
    { $setOnInsert: { seq: USER_SERIAL_BASE } },
    { upsert: true },
  );

  for (let i = 0; i < 10; i++) {
    const counter = await CounterModel.findOneAndUpdate(
      { _id: USER_SERIAL_COUNTER_ID },
      { $inc: { seq: 1 } },
      { new: true },
    ).lean();

    const candidate = String(counter?.seq ?? USER_SERIAL_BASE + 1).padStart(6, "0");
    const exists = await userModel.exists({ username: candidate });
    if (!exists) return candidate;
  }

  return String(Math.floor(100000 + Math.random() * 900000));
};

// Kept for backward compatibility with existing unit tests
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

export const usernameFormatProblem = (username: string): string | null => {
  if (!USERNAME_REGEX.test(username)) return `Username must be ${USERNAME_RULES}`;
  if (RESERVED.has(username)) return "This username is reserved";
  return null;
};
