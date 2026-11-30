import { cert, getApps, initializeApp } from "firebase-admin/app";
import { DecodedIdToken, getAuth } from "firebase-admin/auth";
import config from "../config";
import CustomError from "../helpers/CustomError";
import { ERROR_CODES } from "../config/constants";

export const ALLOWED_FIREBASE_PROVIDERS = [
  "google.com",
  "facebook.com",
  "apple.com",
] as const;

export type AllowedFirebaseProvider = (typeof ALLOWED_FIREBASE_PROVIDERS)[number];

export const initFirebase = (): void => {
  if (
    !config.firebase.projectId ||
    !config.firebase.clientEmail ||
    !config.firebase.privateKey
  ) {
    console.warn(
      "Firebase configuration missing! Social login and FCM are disabled until environment variables are set.",
    );
    return;
  }

  if (!getApps().length) {
    initializeApp({
      credential: cert({
        projectId: config.firebase.projectId,
        clientEmail: config.firebase.clientEmail,
        privateKey: config.firebase.privateKey,
      }),
    });
    console.log("Firebase Admin SDK initialized successfully");
  }
};

export const verifyFirebaseIdToken = async (
  idToken: string,
): Promise<DecodedIdToken> => {
  if (!getApps().length) {
    throw new CustomError(
      503,
      "Firebase authentication is not configured",
      ERROR_CODES.SERVICE_UNAVAILABLE,
    );
  }

  try {
    return await getAuth().verifyIdToken(idToken, true);
  } catch {
    throw new CustomError(
      401,
      "Invalid or expired social authentication token",
      ERROR_CODES.UNAUTHORIZED,
    );
  }
};
