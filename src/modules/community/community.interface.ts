import { Document, Types } from "mongoose";

export type PostType = "text" | "photo" | "poll" | "verse_share";
export type PostCategory = "islamic" | "quran" | "knowledge" | "general";

export interface ICommunityPost extends Document {
  _id: Types.ObjectId;
  author: Types.ObjectId;
  type: PostType;
  category: PostCategory;
  content: string;
  reference?: string;
  media: Array<{ url: string; publicId?: string }>;
  hashtags: string[];
  poll?: {
    question: string;
    options: Array<{ text: string; votesCount: number }>;
    voters: Array<{ user: Types.ObjectId; optionIndex: number }>;
    expiresAt?: Date;
  };
  visibility: "public" | "followers";
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  isPinned: boolean;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICommunityLike extends Document {
  _id: Types.ObjectId;
  post: Types.ObjectId;
  user: Types.ObjectId;
  createdAt: Date;
}

export interface ICommunityComment extends Document {
  _id: Types.ObjectId;
  post: Types.ObjectId;
  author: Types.ObjectId;
  content: string;
  parentComment?: Types.ObjectId;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICommunityReport extends Document {
  _id: Types.ObjectId;
  post: Types.ObjectId;
  reporter: Types.ObjectId;
  reason: string;
  status: "pending" | "reviewed" | "resolved";
  createdAt: Date;
  updatedAt: Date;
}
