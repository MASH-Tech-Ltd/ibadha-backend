import { Request, Response } from "express";
import { Types } from "mongoose";
import { ERROR_CODES, ROLES } from "../../config/constants";
import CustomError from "../../helpers/CustomError";
import { uploadPostImageCloudinary } from "../../helpers/cloudinary";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import {
  createCommentService,
  createPostService,
  deleteCommentService,
  deletePostService,
  getPostByIdService,
  listCommentsService,
  listFeedService,
  reportPostService,
  sharePostService,
  toggleLikePostService,
  votePollService,
} from "./community.service";

const uid = (req: Request) => new Types.ObjectId(String(req.user!._id));

// Upload one post image (multipart field "image"); returns its URL for mediaUrls
export const uploadPostMedia = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) {
    throw new CustomError(400, "Image file is required", ERROR_CODES.VALIDATION_ERROR, [
      { field: "image", message: "Attach an image in the \"image\" field" },
    ]);
  }
  const uploaded = await uploadPostImageCloudinary(req.file.path);
  ApiResponse.sendSuccess(res, 201, "Image uploaded", {
    url: uploaded.secure_url,
    publicId: uploaded.public_id,
  });
});

export const listFeed = asyncHandler(async (req: Request, res: Response) => {
  const result = await listFeedService(
    req.user?._id ? new Types.ObjectId(String(req.user._id)) : undefined,
    req.query as never,
  );
  ApiResponse.sendSuccess(res, 200, "Community feed fetched", result.items, result.meta);
});

export const getPostById = asyncHandler(async (req: Request, res: Response) => {
  const post = await getPostByIdService(String(req.params.postId));
  ApiResponse.sendSuccess(res, 200, "Post fetched", post);
});

export const createPost = asyncHandler(async (req: Request, res: Response) => {
  const post = await createPostService(uid(req), req.body);
  ApiResponse.sendSuccess(res, 201, "Post created", post);
});

export const deletePost = asyncHandler(async (req: Request, res: Response) => {
  await deletePostService(
    uid(req),
    req.user!.role === ROLES.ADMIN,
    String(req.params.postId),
  );
  ApiResponse.sendSuccess(res, 200, "Post deleted", null);
});

export const toggleLikePost = asyncHandler(async (req: Request, res: Response) => {
  const result = await toggleLikePostService(uid(req), String(req.params.postId));
  ApiResponse.sendSuccess(res, 200, "Post like toggled", result);
});

export const sharePost = asyncHandler(async (req: Request, res: Response) => {
  const result = await sharePostService(String(req.params.postId));
  ApiResponse.sendSuccess(res, 200, "Post share recorded", result);
});

export const votePoll = asyncHandler(async (req: Request, res: Response) => {
  const result = await votePollService(
    uid(req),
    String(req.params.postId),
    req.body.optionIndex,
  );
  ApiResponse.sendSuccess(res, 200, "Vote recorded", result);
});

export const listComments = asyncHandler(async (req: Request, res: Response) => {
  const result = await listCommentsService(
    String(req.params.postId),
    Number(req.query.page) || 1,
    Number(req.query.limit) || 20,
  );
  ApiResponse.sendSuccess(res, 200, "Comments fetched", result.items, result.meta);
});

export const createComment = asyncHandler(async (req: Request, res: Response) => {
  const comment = await createCommentService(
    uid(req),
    String(req.params.postId),
    req.body,
  );
  ApiResponse.sendSuccess(res, 201, "Comment added", comment);
});

export const deleteComment = asyncHandler(async (req: Request, res: Response) => {
  await deleteCommentService(
    uid(req),
    req.user!.role === ROLES.ADMIN,
    String(req.params.commentId),
  );
  ApiResponse.sendSuccess(res, 200, "Comment deleted", null);
});

export const reportPost = asyncHandler(async (req: Request, res: Response) => {
  const report = await reportPostService(
    uid(req),
    String(req.params.postId),
    req.body.reason,
  );
  ApiResponse.sendSuccess(res, 201, "Post reported", report);
});
