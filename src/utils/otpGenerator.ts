import crypto from "crypto";

export const generateOtp = (digits = 6): string => {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits;
  return crypto.randomInt(min, max).toString();
};

export const hashValue = (value: string): string => {
  return crypto.createHash("sha256").update(value).digest("hex");
};

export const verifyHashedValue = (plain: string, hashed: string): boolean => {
  const plainHash = hashValue(plain);
  const a = Buffer.from(plainHash, "hex");
  const b = Buffer.from(hashed, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};
