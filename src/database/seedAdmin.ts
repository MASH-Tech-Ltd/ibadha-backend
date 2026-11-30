import bcrypt from "bcrypt";
import config from "../config";
import { DEFAULT_BANGLADESH_USER, ROLES } from "../config/constants";
import { userModel } from "../modules/user/user.models";

// Auto-seed or promote admin user from .env (ADMIN_EMAIL / ADMIN_PASSWORD) on startup
export const seedAdmin = async (): Promise<void> => {
  const { email, password, fullName, phone } = config.admin;

  if (!email || !password) {
    console.warn("[AdminSeed] ADMIN_EMAIL or ADMIN_PASSWORD not set in .env; skipping admin auto-seed.");
    return;
  }

  const existing = await userModel.findOne({ email, isDeleted: false }).select("_id role isEmailVerified");

  if (existing) {
    if (existing.role !== ROLES.ADMIN || !existing.isEmailVerified) {
      await userModel.updateOne(
        { _id: existing._id },
        { $set: { role: ROLES.ADMIN, isEmailVerified: true, status: "active" } },
      );
      console.log(`[AdminSeed] Promoted existing user ${email} to admin.`);
    }
    return;
  }

  const passwordHash = await bcrypt.hash(password, config.security.bcryptRounds);
  await userModel.create({
    fullName,
    email,
    ...(phone ? { phone } : {}),
    passwordHash,
    role: ROLES.ADMIN,
    provider: "local",
    status: "active",
    isEmailVerified: true,
    acceptedTermsAt: new Date(),
    country: DEFAULT_BANGLADESH_USER.COUNTRY,
    language: DEFAULT_BANGLADESH_USER.LANGUAGE,
  });

  console.log(`[AdminSeed] Admin user seeded: ${email}`);
};
