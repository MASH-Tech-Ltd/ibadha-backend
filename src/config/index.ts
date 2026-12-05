import path from "path";
import dotenv from "dotenv";

dotenv.config({ path: path.join(process.cwd(), ".env") });

const parsePrivateKey = (raw?: string): string | undefined => {
  if (!raw) return undefined;
  return raw.replace(/\\n/g, "\n").replace(/^["']|["']$/g, "").trim();
};

const rawBcryptRounds = Number(process.env.BCRYPT_ROUNDS) || 12;

const config = {
  env: process.env.NODE_ENV === "production" ? "production" : "development",
  port: Number(process.env.PORT) || 5000,
  apiPrefix: process.env.API_PREFIX || "/api/v1",
  keepAliveUrl:
    process.env.KEEP_ALIVE_URL || "https://ibadha-backend.onrender.com/api/v1/ping",

  mongoUri: process.env.MONGODB_URI || "",

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || "",
    refreshSecret: process.env.JWT_REFRESH_SECRET || "",
    resetSecret: process.env.JWT_RESET_SECRET || "",
    accessExpires: process.env.JWT_ACCESS_EXPIRES || "15m",
    refreshExpires: process.env.JWT_REFRESH_EXPIRES || "30d",
    shortRefreshExpires: "1d",
    adminRefreshExpires: "3d",
  },

  admin: {
    email: (process.env.ADMIN_EMAIL || "").trim().toLowerCase(),
    password: process.env.ADMIN_PASSWORD || "",
    fullName: process.env.ADMIN_NAME || "IBADAH Admin",
    phone: process.env.ADMIN_PHONE || "",
  },

  security: {
    bcryptRounds: Math.max(rawBcryptRounds, 12),
    corsOrigins: (process.env.CORS_ORIGINS || "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  },

  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || "",
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || "",
    privateKey: parsePrivateKey(process.env.FIREBASE_PRIVATE_KEY),
  },

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
    apiKey: process.env.CLOUDINARY_API_KEY || "",
    apiSecret: process.env.CLOUDINARY_API_SECRET || "",
    avatarFolder: process.env.CLOUDINARY_AVATAR_FOLDER || "ibadah/avatars",
    communityFolder: process.env.CLOUDINARY_COMMUNITY_FOLDER || "ibadah/community",
  },

  smtp: {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.MAIL_FROM || "IBADAH <no-reply@ibadah.app>",
  },

  sms: {
    provider: process.env.SMS_PROVIDER || "console",
    apiKey: process.env.SMS_API_KEY || "",
  },

  otp: {
    expiresMinutes: Number(process.env.OTP_EXPIRES_MINUTES) || 5,
    maxAttempts: Number(process.env.OTP_MAX_ATTEMPTS) || 5,
    resendSeconds: Number(process.env.OTP_RESEND_SECONDS) || 60,
    maxSendsPerHour: 5,
  },

  loginProtection: {
    maxAttempts: Number(process.env.LOGIN_MAX_ATTEMPTS) || 5,
    lockMinutes: Number(process.env.LOGIN_LOCK_MINUTES) || 15,
  },

  agora: {
    appId: process.env.AGORA_APP_ID || "",
    appCertificate: process.env.AGORA_APP_CERTIFICATE || "",
    tokenExpirySeconds: Number(process.env.AGORA_TOKEN_EXPIRY_SECONDS) || 3600,
  },
} as const;

export default config;
