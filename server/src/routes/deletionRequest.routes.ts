import { Router, Request, Response } from "express";
import { DeletionRequestService } from "../services/DeletionRequestService.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import type { AuthenticatedRequest } from "../types/express.js";

const router = Router();

// POST /api/deletion-request — request account deletion
router.post(
  "/",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { user: authUser } = req as unknown as AuthenticatedRequest;
      const { reason } = req.body;

      const result = await DeletionRequestService.createRequest(authUser.id, reason);

      res.status(201).json({
        success: true,
        data: result,
        message:
          "Deletion request submitted. An admin will review it shortly.",
      });
    } catch (error: any) {
      const statusCode =
        error.message?.includes("already have a pending") ? 409 : 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: statusCode === 409 ? "CONFLICT" : "INTERNAL_ERROR",
          message: error.message || "Failed to create deletion request",
        },
      });
    }
  },
);

// GET /api/deletion-request/my — get my deletion request status
router.get(
  "/my",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { user: authUser } = req as unknown as AuthenticatedRequest;

      const result = await DeletionRequestService.getMyRequest(authUser.id);

      if (!result) {
        res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "No deletion request found" },
        });
        return;
      }

      res.json({ success: true, data: result });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to fetch deletion request" },
      });
    }
  },
);

export default router;
