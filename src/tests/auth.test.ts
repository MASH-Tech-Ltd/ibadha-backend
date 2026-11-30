import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateOtp, hashValue, verifyHashedValue } from "../utils/otpGenerator";
import { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } from "../utils/token";
import config from "../config";

describe("Auth crypto & token utilities", () => {
  it("generates a 6-digit numeric OTP and verifies its SHA-256 hash", () => {
    const otp = generateOtp(6);
    assert.match(otp, /^\d{6}$/);
    const hashed = hashValue(otp);
    assert.notEqual(hashed, otp);
    assert.equal(verifyHashedValue(otp, hashed), true);
    assert.equal(verifyHashedValue("000000", hashed), otp === "000000");
  });

  it("enforces bcrypt rounds >= 12", () => {
    assert.ok(config.security.bcryptRounds >= 12);
  });

  it("signs and verifies access & refresh tokens when secrets are set", () => {
    if (!config.jwt.accessSecret || !config.jwt.refreshSecret) {
      return;
    }
    const payload = {
      userId: "507f1f77bcf86cd799439011",
      email: "user@example.com",
      role: "user",
    };
    const access = signAccessToken(payload);
    const decodedAccess = verifyAccessToken(access);
    assert.equal(decodedAccess.userId, "507f1f77bcf86cd799439011");

    const refresh = signRefreshToken(payload, true);
    const decodedRefresh = verifyRefreshToken(refresh);
    assert.equal(decodedRefresh.userId, "507f1f77bcf86cd799439011");
  });
});
