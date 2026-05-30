import { Router, Request, Response } from "express";
import { ReviewService } from "../services/ReviewService.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { validate, validateRequest } from "../middleware/validate.js";
import {
  createReviewSchema,
  reviewsQuerySchema,
} from "../validators/review.validators.js";
import type { AuthenticatedRequest } from "../types/express.js";

const router = Router();

// POST /api/reviews — submit a review
router.post(
  "/",
  authMiddleware,
  validate(createReviewSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const { targetId, rating, comment, callSessionId } = req.body;

      const result = await ReviewService.createReview(
        user.id,
        targetId,
        rating,
        comment,
        callSessionId,
      );

      res.status(201).json({ success: true, data: result });
    } catch (error: any) {
      const statusCode = error.message?.includes("already reviewed") ? 409 : 400;
      res.status(statusCode).json({
        success: false,
        error: {
          code: statusCode === 409 ? "DUPLICATE_REVIEW" : "BAD_REQUEST",
          message: error.message || "Failed to create review",
        },
      });
    }
  },
);

// GET /api/reviews/:targetId — get reviews for a companion
router.get(
  "/:targetId",
  validateRequest({ query: reviewsQuerySchema }),
  async (req: Request, res: Response) => {
    try {
      const targetId = req.params.targetId as string;
      const q = req.query as unknown as { limit: number; offset: number };

      const result = await ReviewService.getReviewsForTarget(targetId, {
        limit: q.limit,
        offset: q.offset,
      });

      res.json({ success: true, data: result });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to fetch reviews" },
      });
    }
  },
);

// GET /api/reviews/user/:userId — get reviews by a user
router.get(
  "/user/:userId",
  authMiddleware,
  validateRequest({ query: reviewsQuerySchema }),
  async (req: Request, res: Response) => {
    try {
      const userId = req.params.userId as string;
      const q = req.query as unknown as { limit: number; offset: number };

      const result = await ReviewService.getReviewsByUser(userId, {
        limit: q.limit,
        offset: q.offset,
      });

      res.json({ success: true, data: result });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to fetch user reviews" },
      });
    }
  },
);

export default router;
