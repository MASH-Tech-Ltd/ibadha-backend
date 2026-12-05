import jwt, { JwtPayload, SignOptions } from "jsonwebtoken";
import config from "../config";

export interface AccessTokenPayload {
  userId: string;
  email?: string | undefined;
  role: string;
}

export interface RefreshTokenPayload {
  userId: string;
  email?: string | undefined;
  role: string;
}

export interface ResetTokenPayload {
  userId: string;
  purpose: "password_reset";
}

export const signAccessToken = (payload: AccessTokenPayload): string => {
  const options: SignOptions = {
    expiresIn: config.jwt.accessExpires as unknown as number,
    algorithm: "HS256",
  };
  return jwt.sign(payload, config.jwt.accessSecret, options);
};

export const signRefreshToken = (
  payload: RefreshTokenPayload,
  rememberMe: boolean,
): string => {
  const expiresIn =
    payload.role === "admin"
      ? config.jwt.adminRefreshExpires
      : rememberMe
        ? config.jwt.refreshExpires
        : config.jwt.shortRefreshExpires;
  const options: SignOptions = {
    expiresIn: expiresIn as unknown as number,
    algorithm: "HS256",
  };
  return jwt.sign(payload, config.jwt.refreshSecret, options);
};

export const signResetToken = (userId: string): string => {
  const options: SignOptions = {
    expiresIn: "10m",
    algorithm: "HS256",
  };
  return jwt.sign(
    { userId, purpose: "password_reset" } satisfies ResetTokenPayload,
    config.jwt.resetSecret,
    options,
  );
};

export const verifyAccessToken = (token: string): AccessTokenPayload & JwtPayload => {
  return jwt.verify(token, config.jwt.accessSecret, {
    algorithms: ["HS256"],
  }) as AccessTokenPayload & JwtPayload;
};

export const verifyRefreshToken = (token: string): RefreshTokenPayload & JwtPayload => {
  return jwt.verify(token, config.jwt.refreshSecret, {
    algorithms: ["HS256"],
  }) as RefreshTokenPayload & JwtPayload;
};

export const verifyResetToken = (token: string): ResetTokenPayload & JwtPayload => {
  return jwt.verify(token, config.jwt.resetSecret, {
    algorithms: ["HS256"],
  }) as ResetTokenPayload & JwtPayload;
};
