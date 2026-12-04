import { Types } from "mongoose";
import CustomError from "../../helpers/CustomError";
import { ERROR_CODES } from "../../config/constants";
import { PaginationMeta } from "../../utils/apiResponse";
import { buildPaginationMeta, paginationHelper } from "../../utils/pagination";
import { userModel } from "../user/user.models";
import {
  CommunityCommentModel,
  CommunityLikeModel,
  CommunityPostModel,
  CommunityReportModel,
} from "./community.models";

export const listFeedService = async (
  userId: Types.ObjectId | undefined,
  query: {
    tab: "for_you" | "following" | "islamic" | "quran" | "knowledge";
    hashtag?: string;
    search?: string;
    page?: number;
    limit?: number;
  },
): Promise<{ items: unknown[]; meta: PaginationMeta }> => {
  const { page, limit, skip } = paginationHelper(query.page, query.limit, 20, 50);
  const filter: Record<string, unknown> = { isDeleted: false };

  if (query.tab === "following") {
    if (!userId) {
      return { items: [], meta: buildPaginationMeta(page, limit, 0) };
    }
    const me = await userModel.findById(userId).select("+following").lean();
    const followingIds = me?.following ?? [];
    filter.author = { $in: [...followingIds, userId] };
  } else if (query.tab !== "for_you") {
    filter.category = query.tab;
    filter.visibility = "public";
  } else {
    filter.visibility = "public";
  }

  if (query.hashtag) {
    filter.hashtags = query.hashtag.replace(/^#/, "").toLowerCase();
  }
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ content: regex }, { reference: regex }, { hashtags: regex }];
  }

  const [posts, total] = await Promise.all([
    CommunityPostModel.find(filter)
      .select("-poll.voters")
      .populate("author", "fullName username avatar")
      .sort({ isPinned: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CommunityPostModel.countDocuments(filter),
  ]);

  let likedSet = new Set<string>();
  if (userId && posts.length > 0) {
    const likes = await CommunityLikeModel.find({
      user: userId,
      post: { $in: posts.map((p) => p._id) },
    })
      .select("post")
      .lean();
    likedSet = new Set(likes.map((l) => l.post.toString()));
  }

  const items = posts.map((p) => ({
    ...p,
    isLiked: likedSet.has(p._id.toString()),
  }));

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

export const getPostByIdService = async (postId: string) => {
  const post = await CommunityPostModel.findOne({ _id: postId, isDeleted: false })
    .select("-poll.voters")
    .populate("author", "fullName username avatar")
    .lean();
  if (!post) {
    throw new CustomError(404, "Post not found", ERROR_CODES.NOT_FOUND);
  }
  return post;
};

export const createPostService = async (
  userId: Types.ObjectId,
  payload: {
    type: "text" | "photo" | "poll" | "verse_share";
    category: "islamic" | "quran" | "knowledge" | "general";
    content: string;
    reference?: string;
    mediaUrls: string[];
    hashtags: string[];
    visibility: "public" | "followers";
    poll?: {
      question: string;
      options: string[];
      expiresAt?: string;
    };
  },
) => {
  const normalizedTags = Array.from(
    new Set(payload.hashtags.map((t) => t.replace(/^#/, "").toLowerCase()).filter(Boolean)),
  );

  const post = await CommunityPostModel.create({
    author: userId,
    type: payload.type,
    category: payload.category,
    content: payload.content,
    reference: payload.reference,
    media: payload.mediaUrls.map((url) => ({ url })),
    hashtags: normalizedTags,
    visibility: payload.visibility,
    ...(payload.poll
      ? {
          poll: {
            question: payload.poll.question,
            options: payload.poll.options.map((text) => ({ text, votesCount: 0 })),
            voters: [],
            ...(payload.poll.expiresAt ? { expiresAt: new Date(payload.poll.expiresAt) } : {}),
          },
        }
      : {}),
  });

  return post.populate("author", "fullName username avatar");
};

export const deletePostService = async (
  userId: Types.ObjectId,
  isAdmin: boolean,
  postId: string,
) => {
  const post = await CommunityPostModel.findOne({ _id: postId, isDeleted: false });
  if (!post) {
    throw new CustomError(404, "Post not found", ERROR_CODES.NOT_FOUND);
  }
  if (!isAdmin && !post.author.equals(userId)) {
    throw new CustomError(403, "Not authorized to delete this post", ERROR_CODES.FORBIDDEN);
  }
  post.isDeleted = true;
  await post.save();
  return post;
};

export const toggleLikePostService = async (userId: Types.ObjectId, postId: string) => {
  const post = await CommunityPostModel.findOne({ _id: postId, isDeleted: false });
  if (!post) {
    throw new CustomError(404, "Post not found", ERROR_CODES.NOT_FOUND);
  }

  const existing = await CommunityLikeModel.findOne({ post: post._id, user: userId });
  if (existing) {
    await existing.deleteOne();
    post.likesCount = Math.max(0, post.likesCount - 1);
    await post.save();
    return { isLiked: false, likesCount: post.likesCount };
  }

  await CommunityLikeModel.create({ post: post._id, user: userId });
  post.likesCount += 1;
  await post.save();
  return { isLiked: true, likesCount: post.likesCount };
};

export const sharePostService = async (postId: string) => {
  const post = await CommunityPostModel.findOneAndUpdate(
    { _id: postId, isDeleted: false },
    { $inc: { sharesCount: 1 } },
    { new: true },
  )
    .select("_id sharesCount")
    .lean();

  if (!post) {
    throw new CustomError(404, "Post not found", ERROR_CODES.NOT_FOUND);
  }
  return post;
};

export const votePollService = async (
  userId: Types.ObjectId,
  postId: string,
  optionIndex: number,
) => {
  const post = await CommunityPostModel.findOne({ _id: postId, isDeleted: false });
  if (!post || !post.poll) {
    throw new CustomError(404, "Poll post not found", ERROR_CODES.NOT_FOUND);
  }
  if (post.poll.expiresAt && post.poll.expiresAt < new Date()) {
    throw new CustomError(400, "Poll has expired", ERROR_CODES.BAD_REQUEST);
  }
  if (optionIndex < 0 || optionIndex >= post.poll.options.length) {
    throw new CustomError(400, "Invalid poll option index", ERROR_CODES.BAD_REQUEST);
  }

  const alreadyVoted = post.poll.voters.some((v) => v.user.equals(userId));
  if (alreadyVoted) {
    throw new CustomError(409, "You have already voted on this poll", ERROR_CODES.CONFLICT);
  }

  post.poll.options[optionIndex]!.votesCount += 1;
  post.poll.voters.push({ user: userId, optionIndex });
  await post.save();

  return {
    question: post.poll.question,
    options: post.poll.options,
  };
};

export const listCommentsService = async (
  postId: string,
  page?: number,
  limit?: number,
) => {
  const p = paginationHelper(page, limit, 20, 50);
  const [items, total] = await Promise.all([
    CommunityCommentModel.find({ post: postId, isDeleted: false })
      .populate("author", "fullName username avatar")
      .sort({ createdAt: -1 })
      .skip(p.skip)
      .limit(p.limit)
      .lean(),
    CommunityCommentModel.countDocuments({ post: postId, isDeleted: false }),
  ]);
  return { items, meta: buildPaginationMeta(p.page, p.limit, total) };
};

export const createCommentService = async (
  userId: Types.ObjectId,
  postId: string,
  payload: { content: string; parentCommentId?: string },
) => {
  const post = await CommunityPostModel.findOne({ _id: postId, isDeleted: false });
  if (!post) {
    throw new CustomError(404, "Post not found", ERROR_CODES.NOT_FOUND);
  }

  const comment = await CommunityCommentModel.create({
    post: post._id,
    author: userId,
    content: payload.content,
    parentComment: payload.parentCommentId,
  });

  await CommunityPostModel.updateOne({ _id: post._id }, { $inc: { commentsCount: 1 } });
  return comment.populate("author", "fullName username avatar");
};

export const deleteCommentService = async (
  userId: Types.ObjectId,
  isAdmin: boolean,
  commentId: string,
) => {
  const comment = await CommunityCommentModel.findOne({
    _id: commentId,
    isDeleted: false,
  });
  if (!comment) {
    throw new CustomError(404, "Comment not found", ERROR_CODES.NOT_FOUND);
  }
  if (!isAdmin && !comment.author.equals(userId)) {
    throw new CustomError(403, "Not authorized to delete comment", ERROR_CODES.FORBIDDEN);
  }
  comment.isDeleted = true;
  await comment.save();
  await CommunityPostModel.updateOne(
    { _id: comment.post, commentsCount: { $gt: 0 } },
    { $inc: { commentsCount: -1 } },
  );
  return comment;
};

export const reportPostService = async (
  reporterId: Types.ObjectId,
  postId: string,
  reason: string,
) => {
  const exists = await CommunityPostModel.exists({ _id: postId, isDeleted: false });
  if (!exists) {
    throw new CustomError(404, "Post not found", ERROR_CODES.NOT_FOUND);
  }
  return CommunityReportModel.create({
    post: postId,
    reporter: reporterId,
    reason,
  });
};
