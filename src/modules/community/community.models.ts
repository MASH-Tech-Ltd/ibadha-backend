import mongoose, { Schema } from "mongoose";
import {
  ICommunityComment,
  ICommunityLike,
  ICommunityPost,
  ICommunityReport,
} from "./community.interface";

const communityPostSchema = new Schema<ICommunityPost>(
  {
    author: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: {
      type: String,
      enum: ["text", "photo", "poll", "verse_share"],
      default: "text",
    },
    category: {
      type: String,
      enum: ["islamic", "quran", "knowledge", "general"],
      default: "islamic",
    },
    content: { type: String, required: true, trim: true, maxlength: 2000 },
    reference: { type: String, trim: true, maxlength: 200 },
    media: [
      {
        url: { type: String, required: true },
        publicId: { type: String },
      },
    ],
    hashtags: { type: [String], default: [] },
    poll: {
      question: { type: String, trim: true, maxlength: 240 },
      options: [
        {
          text: { type: String, required: true, trim: true, maxlength: 120 },
          votesCount: { type: Number, default: 0, min: 0 },
        },
      ],
      voters: [
        {
          user: { type: Schema.Types.ObjectId, ref: "User" },
          optionIndex: { type: Number },
        },
      ],
      expiresAt: { type: Date },
    },
    visibility: {
      type: String,
      enum: ["public", "followers"],
      default: "public",
    },
    likesCount: { type: Number, default: 0, min: 0 },
    commentsCount: { type: Number, default: 0, min: 0 },
    sharesCount: { type: Number, default: 0, min: 0 },
    isPinned: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);

communityPostSchema.index({ isDeleted: 1, category: 1, createdAt: -1 });
communityPostSchema.index({ author: 1, isDeleted: 1, createdAt: -1 });
communityPostSchema.index({ hashtags: 1 });

const communityLikeSchema = new Schema<ICommunityLike>(
  {
    post: { type: Schema.Types.ObjectId, ref: "CommunityPost", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

communityLikeSchema.index({ post: 1, user: 1 }, { unique: true });

const communityCommentSchema = new Schema<ICommunityComment>(
  {
    post: { type: Schema.Types.ObjectId, ref: "CommunityPost", required: true },
    author: { type: Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, required: true, trim: true, maxlength: 1000 },
    parentComment: { type: Schema.Types.ObjectId, ref: "CommunityComment" },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);

communityCommentSchema.index({ post: 1, isDeleted: 1, createdAt: -1 });

const communityReportSchema = new Schema<ICommunityReport>(
  {
    post: { type: Schema.Types.ObjectId, ref: "CommunityPost", required: true },
    reporter: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ["pending", "reviewed", "resolved"],
      default: "pending",
    },
  },
  { timestamps: true, versionKey: false },
);

export const CommunityPostModel =
  (mongoose.models.CommunityPost as mongoose.Model<ICommunityPost>) ||
  mongoose.model<ICommunityPost>("CommunityPost", communityPostSchema);

export const CommunityLikeModel =
  (mongoose.models.CommunityLike as mongoose.Model<ICommunityLike>) ||
  mongoose.model<ICommunityLike>("CommunityLike", communityLikeSchema);

export const CommunityCommentModel =
  (mongoose.models.CommunityComment as mongoose.Model<ICommunityComment>) ||
  mongoose.model<ICommunityComment>("CommunityComment", communityCommentSchema);

export const CommunityReportModel =
  (mongoose.models.CommunityReport as mongoose.Model<ICommunityReport>) ||
  mongoose.model<ICommunityReport>("CommunityReport", communityReportSchema);
