import { Router } from "express";
import { requireAdmin, auditAction } from "../../middleware/adminMiddleware.js";
import { AdminService } from "../../services/AdminService.js";
import { AdminAnalyticsService } from "../../services/AdminAnalyticsService.js";
import { MonitoringService } from "../../services/MonitoringService.js";
import { logger } from "../../lib/logger.js";
import { validateRequest } from "../../middleware/validate.js";
import {
  adminAnalyticsDaysQuerySchema,
  adminCompanionsQuerySchema,
  adminIdParamSchema,
  adminLeaderboardQuerySchema,
  adminModerationBodySchema,
  adminMonitoringErrorsQuerySchema,
  adminPaginationQuerySchema,
  adminPayoutsQuerySchema,
  adminPeriodQuerySchema,
  adminReviewDocumentBodySchema,
  adminRoleBodySchema,
  adminSettingBodySchema,
  adminSettingKeyParamSchema,
  adminTransactionQuerySchema,
  adminUserIdParamSchema,
  adminUsersQuerySchema,
} from "../../validators/admin.validators.js";

const router = Router();

// All admin routes require admin authentication
router.use(requireAdmin);

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// USER MANAGEMENT
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// GET /api/admin/users â€” List users with pagination, search, filters
router.get("/users", validateRequest({ query: adminUsersQuerySchema }), async (req, res) => {
  try {
    const result = await AdminService.listUsers({
      search: req.query.search as string,
      role: req.query.role as string,
      status: req.query.status as string,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      offset: req.query.offset ? Number(req.query.offset) : undefined,
      sortBy: req.query.sortBy as string,
      sortOrder: req.query.sortOrder as "asc" | "desc",
    });
    res.json(result);
  } catch (error) {
    logger.error({ error }, "Failed to list users");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to list users" } });
  }
});

// GET /api/admin/users/:id â€” Get user detail
router.get("/users/:id", validateRequest({ params: adminIdParamSchema }), async (req, res) => {
  try {
    const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const result = await AdminService.getUserDetail(idParam);
    if (!result) {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "User not found" } });
    }
    res.json(result);
  } catch (error) {
    logger.error({ error }, "Failed to get user detail");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get user detail" } });
  }
});

// POST /api/admin/users/:id/ban â€” Ban user
router.post(
  "/users/:id/ban",
  validateRequest({ params: adminIdParamSchema, body: adminModerationBodySchema }),
  auditAction("user_ban", "user"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await AdminService.banUser(idParam, adminId, req.body.reason);
      res.json({ success: true });
    } catch (error) {
      logger.error({ error }, "Failed to ban user");
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to ban user" } });
    }
  },
);

// POST /api/admin/users/:id/unban â€” Unban user
router.post(
  "/users/:id/unban",
  validateRequest({ params: adminIdParamSchema }),
  auditAction("user_unban", "user"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await AdminService.unbanUser(idParam, adminId);
      res.json({ success: true });
    } catch (error) {
      logger.error({ error }, "Failed to unban user");
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to unban user" } });
    }
  },
);

// POST /api/admin/users/:id/suspend â€” Suspend user
router.post(
  "/users/:id/suspend",
  validateRequest({ params: adminIdParamSchema, body: adminModerationBodySchema }),
  auditAction("user_suspend", "user"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await AdminService.suspendUser(idParam, adminId, req.body.reason);
      res.json({ success: true });
    } catch (error) {
      logger.error({ error }, "Failed to suspend user");
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to suspend user" } });
    }
  },
);

// PUT /api/admin/users/:id/role â€” Assign role
router.put(
  "/users/:id/role",
  validateRequest({ params: adminIdParamSchema, body: adminRoleBodySchema }),
  auditAction("role_assign", "user"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const { role } = req.body;
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await AdminService.assignRole(idParam, adminId, role);
      res.json({ success: true });
    } catch (error) {
      logger.error({ error }, "Failed to assign role");
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to assign role" } });
    }
  },
);

// GET /api/admin/users/:id/activity â€” Get user activity log
router.get("/users/:id/activity", validateRequest({ params: adminIdParamSchema }), async (req, res) => {
  try {
    const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const logs = await AdminService.getAuditLogs(50, 0, idParam);
    res.json(logs);
  } catch (error) {
    logger.error({ error }, "Failed to get activity log");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get activity log" } });
  }
});

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// COMPANION MANAGEMENT
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// GET /api/admin/companions â€” List companions with filters
router.get("/companions", validateRequest({ query: adminCompanionsQuerySchema }), async (req, res) => {
  try {
    const result = await AdminService.listCompanions({
      search: req.query.search as string,
      verificationStatus: req.query.verificationStatus as string,
      minRating: req.query.minRating ? Number(req.query.minRating) : undefined,
      maxRating: req.query.maxRating ? Number(req.query.maxRating) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      offset: req.query.offset ? Number(req.query.offset) : undefined,
    });
    res.json(result);
  } catch (error) {
    logger.error({ error }, "Failed to list companions");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to list companions" } });
  }
});

// GET /api/admin/companions/:id â€” Get companion detail with metrics
router.get("/companions/:id", validateRequest({ params: adminIdParamSchema }), async (req, res) => {
  try {
    const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const [detail, metrics] = await Promise.all([
      AdminService.getUserDetail(idParam),
      AdminService.getCompanionMetrics(idParam),
    ]);
    if (!detail) {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Companion not found" } });
    }
    res.json({ ...detail, metrics });
  } catch (error) {
    logger.error({ error }, "Failed to get companion detail");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get companion detail" } });
  }
});

// GET /api/admin/companions/:id/metrics â€” Get companion performance metrics
router.get("/companions/:id/metrics", validateRequest({ params: adminIdParamSchema }), async (req, res) => {
  try {
    const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const metrics = await AdminService.getCompanionMetrics(idParam);
    res.json(metrics);
  } catch (error) {
    logger.error({ error }, "Failed to get companion metrics");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get companion metrics" } });
  }
});

// GET /api/admin/companions/:id/payouts — Get companion payout history
router.get("/companions/:id/payouts", validateRequest({ params: adminIdParamSchema, query: adminPaginationQuerySchema }), async (req, res) => {
  try {
    const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const limit = req.query.limit ? Number(req.query.limit) : 20;
    const offset = req.query.offset ? Number(req.query.offset) : 0;
    const result = await AdminService.getCompanionPayouts(idParam, limit, offset);
    res.json(result);
  } catch (error) {
    logger.error({ error }, "Failed to get companion payouts");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get companion payouts" } });
  }
});

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// REVENUE MANAGEMENT
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// GET /api/admin/revenue/overview â€” Revenue dashboard data
router.get("/revenue/overview", validateRequest({ query: adminPeriodQuerySchema }), async (req, res) => {
  try {
    const period =
      (req.query.period as "day" | "week" | "month" | "year") || "month";
    const result = await AdminService.getRevenueOverview(period);
    res.json(result);
  } catch (error) {
    logger.error({ error }, "Failed to get revenue overview");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get revenue overview" } });
  }
});

// GET /api/admin/revenue/transactions â€” Transaction history with filters
router.get("/revenue/transactions", validateRequest({ query: adminTransactionQuerySchema }), async (req, res) => {
  try {
    const result = await AdminService.getTransactionHistory({
      userId: req.query.userId as string,
      type: req.query.type as string,
      status: req.query.status as string,
      from: req.query.from as string,
      to: req.query.to as string,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      offset: req.query.offset ? Number(req.query.offset) : undefined,
    });
    res.json(result);
  } catch (error) {
    logger.error({ error }, "Failed to get transactions");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get transactions" } });
  }
});

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// PAYOUTS
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// GET /api/admin/payouts â€” List all payouts
router.get("/payouts", validateRequest({ query: adminPayoutsQuerySchema }), async (req, res) => {
  try {
    const result = await AdminService.listPayouts(
      req.query.status as string,
      req.query.limit ? Number(req.query.limit) : undefined,
      req.query.offset ? Number(req.query.offset) : undefined,
    );
    res.json(result);
  } catch (error) {
    logger.error({ error }, "Failed to list payouts");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to list payouts" } });
  }
});

// POST /api/admin/payouts/:id/process â€” Process a payout
router.post(
  "/payouts/:id/process",
  validateRequest({ params: adminIdParamSchema }),
  auditAction("payout_process", "payout"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await AdminService.processPayout(idParam, adminId);
      res.json({ success: true });
    } catch (error) {
      logger.error({ error }, "Failed to process payout");
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to process payout" } });
    }
  },
);

// POST /api/admin/payouts/:id/complete  Complete a payout
router.post(
  "/payouts/:id/complete",
  validateRequest({ params: adminIdParamSchema }),
  auditAction("payout_complete", "payout"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const referenceId = req.body.referenceId as string | undefined;
      await AdminService.completePayout(idParam, adminId, referenceId);
      res.json({ success: true });
    } catch (error) {
      logger.error({ error }, "Failed to complete payout");
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to complete payout" } });
    }
  },
);

// POST /api/admin/payouts/:id/reject  Reject a payout
router.post(
  "/payouts/:id/reject",
  validateRequest({ params: adminIdParamSchema }),
  auditAction("payout_reject", "payout"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const reason = req.body.reason as string | undefined;
      await AdminService.rejectPayout(idParam, adminId, reason);
      res.json({ success: true });
    } catch (error: any) {
      logger.error({ error }, "Failed to reject payout");
      const status = error.message?.includes("Only pending") ? 400 : 500;
      res.status(status).json({ success: false, error: { code: status === 400 ? "BAD_REQUEST" : "INTERNAL_ERROR", message: error.message || "Failed to reject payout" } });
    }
  },
);

// VERIFICATION
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// GET /api/admin/verification/pending â€” Pending verification queue
router.get("/verification/pending", validateRequest({ query: adminPaginationQuerySchema }), async (req, res) => {
  try {
    const result = await AdminService.getPendingVerifications(
      req.query.limit ? Number(req.query.limit) : undefined,
      req.query.offset ? Number(req.query.offset) : undefined,
    );
    res.json(result);
  } catch (error) {
    logger.error({ error }, "Failed to get pending verifications");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get pending verifications" } });
  }
});

// POST /api/admin/verification/documents/:id/review â€” Approve/reject document
router.post(
  "/verification/documents/:id/review",
  validateRequest({ params: adminIdParamSchema, body: adminReviewDocumentBodySchema }),
  auditAction("verification_review", "verification_document"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const { status, notes } = req.body;
      await AdminService.reviewVerificationDoc(
        Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
        adminId,
        status,
        notes,
      );
      res.json({ success: true });
    } catch (error) {
      logger.error({ error }, "Failed to review verification document");
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to review verification document" } });
    }
  },
);

// GET /api/admin/verification/history/:userId â€” Verification history for user
router.get("/verification/history/:userId", validateRequest({ params: adminUserIdParamSchema }), async (req, res) => {
  try {
    const history = await AdminService.getVerificationHistory(
      Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId,
    );
    res.json(history);
  } catch (error) {
    logger.error({ error }, "Failed to get verification history");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get verification history" } });
  }
});

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// ANALYTICS
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// GET /api/admin/analytics/metrics â€” Key metrics cards
router.get("/analytics/metrics", async (req, res) => {
  try {
    const metrics = await AdminAnalyticsService.getKeyMetrics();
    res.json(metrics);
  } catch (error) {
    logger.error({ error }, "Failed to get key metrics");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get key metrics" } });
  }
});

// GET /api/admin/analytics/user-growth â€” User registration trends
// GET /api/admin/analytics/sessions â€” Session analytics
router.get("/analytics/sessions", validateRequest({ query: adminAnalyticsDaysQuerySchema }), async (req, res) => {
  try {
    const days = req.query.days ? Number(req.query.days) : 30;
    const analytics = await AdminAnalyticsService.getSessionAnalytics(days);
    res.json(analytics);
  } catch (error) {
    logger.error({ error }, "Failed to get session analytics");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get session analytics" } });
  }
});

// GET /api/admin/analytics/revenue â€” Revenue trends
router.get("/analytics/revenue", validateRequest({ query: adminAnalyticsDaysQuerySchema }), async (req, res) => {
  try {
    const days = req.query.days ? Number(req.query.days) : 30;
    const analytics = await AdminAnalyticsService.getRevenueAnalytics(days);
    res.json(analytics);
  } catch (error) {
    logger.error({ error }, "Failed to get revenue analytics");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get revenue analytics" } });
  }
});

// GET /api/admin/analytics/geographic â€” Geographic distribution
router.get("/analytics/geographic", async (req, res) => {
  try {
    const distribution =
      await AdminAnalyticsService.getGeographicDistribution();
    res.json(distribution);
  } catch (error) {
    logger.error({ error }, "Failed to get geographic distribution");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get geographic distribution" } });
  }
});

// GET /api/admin/analytics/leaderboard â€” Companion leaderboard
router.get("/analytics/leaderboard", validateRequest({ query: adminLeaderboardQuerySchema }), async (req, res) => {
  try {
    const metric =
      (req.query.metric as "rating" | "sessions" | "earnings") || "rating";
    const limit = req.query.limit ? Number(req.query.limit) : 10;
    const leaderboard = await AdminAnalyticsService.getCompanionLeaderboard(
      metric,
      limit,
    );
    res.json(leaderboard);
  } catch (error) {
    logger.error({ error }, "Failed to get leaderboard");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get leaderboard" } });
  }
});

// GET /api/admin/analytics/retention â€” Retention analysis
router.get("/analytics/retention", validateRequest({ query: adminAnalyticsDaysQuerySchema }), async (req, res) => {
  try {
    const days = req.query.days ? Number(req.query.days) : 30;
    const retention = await AdminAnalyticsService.getRetentionAnalysis(days);
    res.json(retention);
  } catch (error) {
    logger.error({ error }, "Failed to get retention analysis");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get retention analysis" } });
  }
});

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// MONITORING
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// GET /api/admin/monitoring/realtime â€” Active users/companions count
router.get("/monitoring/realtime", async (req, res) => {
  try {
    const stats = await MonitoringService.getRealtimeStats();
    res.json(stats);
  } catch (error) {
    logger.error({ error }, "Failed to get realtime stats");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get realtime stats" } });
  }
});

// GET /api/admin/monitoring/websocket â€” WebSocket stats
router.get("/monitoring/websocket", async (req, res) => {
  try {
    const stats = MonitoringService.getWebSocketStats();
    res.json(stats);
  } catch (error) {
    logger.error({ error }, "Failed to get WebSocket stats");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get WebSocket stats" } });
  }
});

// GET /api/admin/monitoring/health â€” Server health metrics
router.get("/monitoring/health", async (req, res) => {
  try {
    const health = MonitoringService.getServerHealth();
    res.json(health);
  } catch (error) {
    logger.error({ error }, "Failed to get server health");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get server health" } });
  }
});

// GET /api/admin/monitoring/database â€” Database status
router.get("/monitoring/database", async (req, res) => {
  try {
    const status = await MonitoringService.getDatabaseStatus();
    res.json(status);
  } catch (error) {
    logger.error({ error }, "Failed to get database status");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get database status" } });
  }
});

// GET /api/admin/monitoring/errors â€” Recent error logs
router.get("/monitoring/errors", validateRequest({ query: adminMonitoringErrorsQuerySchema }), async (req, res) => {
  try {
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const errors = MonitoringService.getRecentErrors(limit);
    res.json(errors);
  } catch (error) {
    logger.error({ error }, "Failed to get error logs");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get error logs" } });
  }
});

// GET /api/admin/monitoring/uptime â€” System uptime
router.get("/monitoring/uptime", async (req, res) => {
  try {
    const uptime = MonitoringService.getSystemUptime();
    res.json(uptime);
  } catch (error) {
    logger.error({ error }, "Failed to get system uptime");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get system uptime" } });
  }
});

// GET /api/admin/monitoring/per-route - Per-route response time breakdown
router.get("/monitoring/per-route", async (req, res) => {
  try {
    const metrics = MonitoringService.getPerRouteMetrics();
    res.json(metrics);
  } catch (error) {
    logger.error({ error }, "Failed to get per-route metrics");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get per-route metrics" } });
  }
});

// GET /api/admin/monitoring/call-metrics - Today's call stats
router.get("/monitoring/call-metrics", async (req, res) => {
  try {
    const metrics = await MonitoringService.getCallMetrics();
    res.json(metrics);
  } catch (error) {
    logger.error({ error }, "Failed to get call metrics");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get call metrics" } });
  }
});

// GET /api/admin/monitoring/alerts - System-generated alerts
router.get("/monitoring/alerts", async (req, res) => {
  try {
    const alerts = MonitoringService.getSystemAlerts();
    res.json(alerts);
  } catch (error) {
    logger.error({ error }, "Failed to get system alerts");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get system alerts" } });
  }
});

// GET /api/admin/monitoring/combined - All monitoring data in one call
router.get("/monitoring/combined", async (req, res) => {
  try {
    const data = await MonitoringService.getCombined();
    res.json(data);
  } catch (error) {
    logger.error({ error }, "Failed to get combined monitoring data");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get combined monitoring data" } });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// SETTINGS
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// GET /api/admin/settings â€” Get all settings
router.get("/settings", async (req, res) => {
  try {
    const settings = await AdminService.getSettings();
    res.json(settings);
  } catch (error) {
    logger.error({ error }, "Failed to get settings");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get settings" } });
  }
});

// PUT /api/admin/settings/:key â€” Update a setting
router.put(
  "/settings/:key",
  validateRequest({ params: adminSettingKeyParamSchema, body: adminSettingBodySchema }),
  auditAction("setting_update", "admin_settings"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const keyParam = Array.isArray(req.params.key) ? req.params.key[0] : req.params.key;
      await AdminService.updateSetting(keyParam, req.body.value, adminId);
      res.json({ success: true });
    } catch (error) {
      logger.error({ error }, "Failed to update setting");
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to update setting" } });
    }
  },
);

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// AUDIT LOG
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// GET /api/admin/audit-logs â€” Get audit logs
router.get("/audit-logs", validateRequest({ query: adminPaginationQuerySchema }), async (req, res) => {
  try {
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const offset = req.query.offset ? Number(req.query.offset) : 0;
    const logs = await AdminService.getAuditLogs(limit, offset);
    res.json(logs);
  } catch (error) {
    logger.error({ error }, "Failed to get audit logs");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get audit logs" } });
  }
});

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// REPORTS
//

// GET /api/admin/reports — List all reports
router.get("/reports", validateRequest({ query: adminPaginationQuerySchema }), async (req, res) => {
  try {
    const { ReportService } = await import("../../services/ReportService.js");
    const result = await ReportService.getAllReports({
      status: req.query.status as string | undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      offset: req.query.offset ? Number(req.query.offset) : undefined,
    });
    res.json(result);
  } catch (error) {
    logger.error({ error }, "Failed to list reports");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to list reports" } });
  }
});

// GET /api/admin/reports/:id — Get report detail
router.get("/reports/:id", validateRequest({ params: adminIdParamSchema }), async (req, res) => {
  try {
    const { ReportService } = await import("../../services/ReportService.js");
    const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const result = await ReportService.getReportById(idParam);
    if (!result) {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Report not found" } });
    }
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error({ error }, "Failed to get report detail");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get report detail" } });
  }
});

// PATCH /api/admin/reports/:id/resolve — Resolve a report
router.patch(
  "/reports/:id/resolve",
  validateRequest({ params: adminIdParamSchema }),
  auditAction("report_resolve", "report"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const { ReportService } = await import("../../services/ReportService.js");
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const result = await ReportService.resolveReport(idParam, adminId);
      res.json({ success: true, data: result });
    } catch (error: any) {
      const status = error.message?.includes("not found") ? 404 : error.message?.includes("already") ? 400 : 500;
      logger.error({ error }, "Failed to resolve report");
      res.status(status).json({ success: false, error: { code: status === 500 ? "INTERNAL_ERROR" : "BAD_REQUEST", message: error.message || "Failed to resolve report" } });
    }
  },
);

// PATCH /api/admin/reports/:id/dismiss — Dismiss a report
router.patch(
  "/reports/:id/dismiss",
  validateRequest({ params: adminIdParamSchema }),
  auditAction("report_dismiss", "report"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const { ReportService } = await import("../../services/ReportService.js");
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const result = await ReportService.dismissReport(idParam, adminId);
      res.json({ success: true, data: result });
    } catch (error: any) {
      const status = error.message?.includes("not found") ? 404 : error.message?.includes("already") ? 400 : 500;
      logger.error({ error }, "Failed to dismiss report");
      res.status(status).json({ success: false, error: { code: status === 500 ? "INTERNAL_ERROR" : "BAD_REQUEST", message: error.message || "Failed to dismiss report" } });
    }
  },
);

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// DELETION REQUESTS
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// GET /api/admin/deletion-requests — List deletion requests
router.get(
  "/deletion-requests",
  validateRequest({ query: adminPaginationQuerySchema }),
  async (req, res) => {
    try {
      const { DeletionRequestService } = await import("../../services/DeletionRequestService.js");
      const result = await DeletionRequestService.getAllRequests({
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        offset: req.query.offset ? Number(req.query.offset) : undefined,
        status: req.query.status as string,
      });
      res.json({ success: true, data: result });
    } catch (error) {
      logger.error({ error }, "Failed to list deletion requests");
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to list deletion requests" } });
    }
  },
);

// GET /api/admin/deletion-requests/:id — Get deletion request details
router.get(
  "/deletion-requests/:id",
  validateRequest({ params: adminIdParamSchema }),
  async (req, res) => {
    try {
      const { DeletionRequestService } = await import("../../services/DeletionRequestService.js");
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const result = await DeletionRequestService.getRequestById(idParam);

      if (!result) {
        res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Deletion request not found" } });
        return;
      }

      res.json({ success: true, data: result });
    } catch (error) {
      logger.error({ error }, "Failed to get deletion request");
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get deletion request" } });
    }
  },
);

// POST /api/admin/deletion-requests/:id/approve — Approve deletion & anonymize data
router.post(
  "/deletion-requests/:id/approve",
  validateRequest({ params: adminIdParamSchema }),
  auditAction("deletion_approve", "deletion_request"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const { DeletionRequestService } = await import("../../services/DeletionRequestService.js");
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { notes } = req.body;

      const result = await DeletionRequestService.approveDeletion(idParam, adminId, notes);

      res.json({
        success: true,
        data: result,
        message: "Account deletion approved. User data has been anonymized.",
      });
    } catch (error: any) {
      const status = error.message?.includes("not found") ? 404 : error.message?.includes("already") ? 400 : 500;
      logger.error({ error }, "Failed to approve deletion request");
      res.status(status).json({ success: false, error: { code: status === 500 ? "INTERNAL_ERROR" : "BAD_REQUEST", message: error.message || "Failed to approve deletion request" } });
    }
  },
);

// POST /api/admin/deletion-requests/:id/reject — Reject deletion request
router.post(
  "/deletion-requests/:id/reject",
  validateRequest({ params: adminIdParamSchema }),
  auditAction("deletion_reject", "deletion_request"),
  async (req, res) => {
    try {
      const adminId = (req as any).user.id;
      const { DeletionRequestService } = await import("../../services/DeletionRequestService.js");
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { notes } = req.body;

      const result = await DeletionRequestService.rejectDeletion(idParam, adminId, notes);

      res.json({
        success: true,
        data: result,
        message: "Deletion request rejected.",
      });
    } catch (error: any) {
      const status = error.message?.includes("not found") ? 404 : error.message?.includes("already") ? 400 : 500;
      logger.error({ error }, "Failed to reject deletion request");
      res.status(status).json({ success: false, error: { code: status === 500 ? "INTERNAL_ERROR" : "BAD_REQUEST", message: error.message || "Failed to reject deletion request" } });
    }
  },
);

// EXPORT
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// GET /api/admin/export/users â€” Export users CSV
router.get("/export/users", async (req, res) => {
  try {
    const result = await AdminService.listUsers({ limit: 10000, offset: 0 });
    const csv = generateCSV(result.users, [
      "id",
      "name",
      "email",
      "role",
      "status",
      "createdAt",
      "verified",
      "isOnline",
      "country",
    ]);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=users.csv");
    res.send(csv);
  } catch (error) {
    logger.error({ error }, "Failed to export users");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to export users" } });
  }
});

// GET /api/admin/export/transactions â€” Export transactions CSV
router.get("/export/transactions", async (req, res) => {
  try {
    const result = await AdminService.getTransactionHistory({
      limit: 10000,
      offset: 0,
      from: req.query.from as string,
      to: req.query.to as string,
    });
    const csv = generateCSV(result.transactions, [
      "id",
      "userId",
      "userName",
      "amountInr",
      "credits",
      "type",
      "status",
      "createdAt",
    ]);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      "attachment; filename=transactions.csv",
    );
    res.send(csv);
  } catch (error) {
    logger.error({ error }, "Failed to export transactions");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to export transactions" } });
  }
});

// GET /api/admin/export/companions â€” Export companions CSV
router.get("/export/companions", async (req, res) => {
  try {
    const result = await AdminService.listCompanions({
      limit: 10000,
      offset: 0,
    });
    const csv = generateCSV(result.companions, [
      "id",
      "name",
      "email",
      "rating",
      "verificationStatus",
      "earningsTotal",
      "isOnline",
      "country",
    ]);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=companions.csv");
    res.send(csv);
  } catch (error) {
    logger.error({ error }, "Failed to export companions");
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to export companions" } });
  }
});

// â”€â”€â”€ CSV Helper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function generateCSV(data: any[], columns: string[]): string {
  if (data.length === 0) return columns.join(",") + "\n";

  const header = columns.join(",");
  const rows = data.map((row) =>
    columns
      .map((col) => {
        const val = row[col];
        if (val === null || val === undefined) return "";
        const str = String(val);
        // Escape CSV values with commas or quotes
        if (str.includes(",") || str.includes('"') || str.includes("\n")) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      })
      .join(","),
  );

  return [header, ...rows].join("\n");
}

export default router;
