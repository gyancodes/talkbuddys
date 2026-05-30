import { Router, Request, Response } from "express";
import { ReportService } from "../services/ReportService.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { validate, validateRequest } from "../middleware/validate.js";
import {
  createReportSchema,
  reportQuerySchema,
} from "../validators/report.validators.js";
import type { AuthenticatedRequest } from "../types/express.js";

const router = Router();

// POST /api/reports — companion reports a user
router.post(
  "/",
  authMiddleware,
  validate(createReportSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const { reportedUserId, reason, description, callSessionId } = req.body;

      const result = await ReportService.createReport(
        user.id,
        reportedUserId,
        reason,
        description,
        callSessionId,
      );

      res.status(201).json({ success: true, data: result });
    } catch (error: any) {
      const statusCode = error.message?.includes("report yourself") ? 400 : 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: statusCode === 400 ? "BAD_REQUEST" : "INTERNAL_ERROR",
          message: error.message || "Failed to create report",
        },
      });
    }
  },
);

// GET /api/reports/my — get my reports
router.get(
  "/my",
  authMiddleware,
  validateRequest({ query: reportQuerySchema }),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const q = req.query as unknown as { limit: number; offset: number };

      const result = await ReportService.getMyReports(user.id, {
        limit: q.limit,
        offset: q.offset,
      });

      res.json({ success: true, data: result });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to fetch reports" },
      });
    }
  },
);

export default router;
