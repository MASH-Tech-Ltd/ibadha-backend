import { Types } from "mongoose";
import { UserRole } from "../config/constants";

export interface AuthenticatedUser {
  _id: string | Types.ObjectId;
  email?: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}
