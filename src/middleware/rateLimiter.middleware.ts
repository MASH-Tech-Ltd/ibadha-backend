import mongoose, { Schema } from "mongoose";
import rateLimit, { IncrementResponse, Store } from "express-rate-limit";
import { getClientIp } from "../utils/ipUtils";
import { ERROR_CODES } from "../config/constants";

interface IRateLimitDoc {
  _id: string;
  hits: number;
  resetTime: Date;
}

const rateLimitSchema = new Schema<IRateLimitDoc>(
  {
    _id: { type: String, required: true },
    hits: { type: Number, default: 0 },
    resetTime: { type: Date, required: true, expires: 0 },
  },
  { versionKey: false, collection: "rateLimits" },
);

const RateLimitModel =
  (mongoose.models.RateLimit as mongoose.Model<IRateLimitDoc>) ||
  mongoose.model<IRateLimitDoc>("RateLimit", rateLimitSchema);

class MongoRateLimitStore implements Store {
  private windowMs = 15 * 60 * 1000;
  prefix: string;

  constructor(prefix = "rl:") {
    this.prefix = prefix;
  }

  init(options: { windowMs: number }): void {
    this.windowMs = options.windowMs;
  }

  async increment(key: string): Promise<IncrementResponse> {
    const namespacedKey = `${this.prefix}${key}`;
    const now = new Date();
    const nextReset = new Date(now.getTime() + this.windowMs);

    if (mongoose.connection.readyState !== 1) {
      return { totalHits: 1, resetTime: nextReset };
    }

    await RateLimitModel.deleteOne({ _id: namespacedKey, resetTime: { $lte: now } });

    const doc = await RateLimitModel.findOneAndUpdate(
      { _id: namespacedKey },
      {
        $inc: { hits: 1 },
        $setOnInsert: { resetTime: nextReset },
      },
      { upsert: true, new: true },
    ).lean();

    return {
      totalHits: doc?.hits ?? 1,
      resetTime: doc?.resetTime ?? nextReset,
    };
  }

  async decrement(key: string): Promise<void> {
    if (mongoose.connection.readyState !== 1) return;
    await RateLimitModel.updateOne(
      { _id: `${this.prefix}${key}`, hits: { $gt: 0 } },
      { $inc: { hits: -1 } },
    );
  }

  async resetKey(key: string): Promise<void> {
    if (mongoose.connection.readyState !== 1) return;
    await RateLimitModel.deleteOne({ _id: `${this.prefix}${key}` });
  }
}

export const rateLimiter = (
  windowMinutes = 15,
  maxRequests = 300,
  customMessage?: string,
  prefix = "rl:",
  keyGenerator?: (req: any) => string,
) => {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    store: new MongoRateLimitStore(prefix),
    keyGenerator: keyGenerator ?? ((req) => getClientIp(req)),
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message:
          customMessage ||
          `Too many requests. Please try again after ${windowMinutes} minutes.`,
        errorCode: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      });
    },
  });
};

export const globalApiLimiter = rateLimiter(
  15,
  2000,
  "Too many requests. Please try again later.",
  "global:",
);
