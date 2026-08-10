import { Router, Request, Response } from "express";
import { config } from "../config/index.js";
import { logAudit, logSecurity } from "../lib/logger.js";
import { logger } from "../lib/logger.js";
import { WalletService } from "../services/WalletService.js";
import { GatewayError, getPaymentGateway } from "../services/PaymentGateway.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { validate, validateRequest } from "../middleware/validate.js";
import {
  addDemoCoinsSchema,
  createOrderSchema,
  transactionsQuerySchema,
  type TransactionsQuery,
  type WithdrawalsQuery,
  verifyPaymentSchema,
  withdrawSchema,
  withdrawalsQuerySchema,
} from "../validators/wallet.validators.js";
import type { AuthenticatedRequest } from "../types/express.js";

const router = Router();

// ─── GET /api/wallet/balance ────────────────────────────────────
// Returns current wallet balance and credit totals.

router.get("/balance", authMiddleware, async (req: Request, res: Response) => {
  try {
    const { user } = req as unknown as AuthenticatedRequest;
    const balance = await WalletService.getBalance(user.id);
    res.json({ success: true, data: balance });
  } catch (error) {
    logger.error({ error, userId: (req as any).user?.id }, "Failed to fetch balance");
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Failed to fetch balance" },
    });
  }
});

// ─── GET /api/wallet/summary ────────────────────────────────────
// Returns full wallet summary including balance, totals, and last transaction date.

router.get("/summary", authMiddleware, async (req: Request, res: Response) => {
  try {
    const { user } = req as unknown as AuthenticatedRequest;
    const summary = await WalletService.getWalletSummary(user.id);
    res.json({ success: true, data: summary });
  } catch (error) {
    logger.error({ error, userId: (req as any).user?.id }, "Failed to fetch wallet summary");
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Failed to fetch wallet summary" },
    });
  }
});

// ─── POST /api/wallet/create-order ──────────────────────────────
// Creates a payment order via the gateway and records a pending transaction.

router.post(
  "/create-order",
  authMiddleware,
  validate(createOrderSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const { amount } = req.body;
      const result = await WalletService.createOrder(user.id, amount);

      logAudit("wallet_order_created", user.id, {
        orderId: result.orderId,
        amount,
        credits: result.credits,
      });

      res.status(201).json({ success: true, data: result });
    } catch (error: any) {
      logger.error({ error, userId: (req as any).user?.id }, "Failed to create order");
      const message = error?.message || "Failed to create order";
      const statusCode =
        error instanceof GatewayError
          ? error.statusCode
          : message.includes("Minimum recharge amount") ||
              message.includes("Maximum recharge amount")
            ? 400
            : 500;

      res.status(statusCode).json({
        success: false,
        error: {
          code: statusCode === 400 ? "BAD_REQUEST" : "INTERNAL_ERROR",
          message,
        },
      });
    }
  },
);

// ─── POST /api/wallet/verify-payment ────────────────────────────
// Verifies a payment with the gateway and credits the wallet atomically.

router.post(
  "/verify-payment",
  authMiddleware,
  validate(verifyPaymentSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const { orderId, paymentId, signature } = req.body;

      const result = await WalletService.verifyPayment(
        user.id,
        orderId,
        paymentId,
        signature,
      );

      logAudit("wallet_payment_verified", user.id, {
        orderId,
        paymentId,
        credits: result.credits,
        newBalance: result.newBalance,
      });

      res.json({ success: true, data: result });
    } catch (error: any) {
      logger.error({ error, userId: (req as any).user?.id }, "Payment verification failed");
      res.status(400).json({
        success: false,
        error: {
          code: "PAYMENT_VERIFICATION_FAILED",
          message: error.message || "Payment verification failed",
        },
      });
    }
  },
);

// ─── GET /api/wallet/transactions ───────────────────────────────
// Returns paginated and filtered transaction history for the authenticated user.

router.get(
  "/transactions",
  authMiddleware,
  validateRequest({ query: transactionsQuerySchema }),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const { limit, offset, type, status, from, to, sort } =
        req.query as unknown as TransactionsQuery;
      const result = await WalletService.getTransactions(user.id, {
        limit,
        offset,
        type,
        status,
        from,
        to,
        sort,
      });

      res.json({ success: true, data: result });
    } catch (error) {
      logger.error(
        { error, userId: (req as any).user?.id },
        "Failed to fetch transactions",
      );
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to fetch transactions" },
      });
    }
  },
);

// ─── POST /api/wallet/add-demo-coins ────────────────────────────
// Adds demo coins to user's wallet for testing purposes.
// Disabled in production — only reachable in development/staging.

router.post(
  "/add-demo-coins",
  authMiddleware,
  validate(addDemoCoinsSchema),
  async (req: Request, res: Response) => {
    try {
      if (config.nodeEnv === "production") {
        res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Route not found" },
        });
        return;
      }

      const { user } = req as unknown as AuthenticatedRequest;
      const amount = req.body.amount;

      const result = await WalletService.addDemoCoins(user.id, amount);

      logAudit("demo_coins_added", user.id, {
        amount,
        newBalance: result.newBalance,
      });

      res.json({ success: true, data: result });
    } catch (error: any) {
      logger.error({ error, userId: (req as any).user?.id }, "Failed to add demo coins");
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: error.message || "Failed to add demo coins",
        },
      });
    }
  },
);

// ─── POST /api/wallet/webhook ───────────────────────────────────
// Receives async payment notifications from the payment gateway.
// No auth required — validated via webhook signature.

router.post("/webhook", async (req: Request, res: Response) => {
  try {
    const signature = req.headers["x-razorpay-signature"] as string;

    if (!signature) {
      logSecurity("webhook_missing_signature", {
        ip: req.ip,
        headers: Object.keys(req.headers),
      });
      res.status(400).json({ ok: false, error: "Missing signature" });
      return;
    }

    // Verify webhook signature against the RAW request body (Razorpay signs
    // the exact bytes sent). `express.raw` is mounted for this path in server.ts
    // so req.body is the unparsed Buffer.
    const gateway = getPaymentGateway();
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body.toString("utf8")
      : JSON.stringify(req.body);
    const isValid = gateway.verifyWebhookSignature(rawBody, signature);

    if (!isValid) {
      logSecurity("webhook_invalid_signature", {
        ip: req.ip,
        event: req.body?.event,
      });
      res.status(401).json({ ok: false, error: "Invalid signature" });
      return;
    }

    // Process the webhook event
    const event =
      Buffer.isBuffer(req.body) ? JSON.parse(rawBody) : req.body;

    const result = await WalletService.processWebhookEvent(event);

    logAudit("webhook_processed", "system", {
      event: event.event,
      orderId: event.payload?.payment?.entity?.order_id,
      result,
    });

    // 200 for handled events (including duplicates/unknown orders) so the
    // gateway does not retry. Processing is idempotent via creditWalletForOrder.
    res.json({ ok: true, ...result });
  } catch (error: any) {
    logger.error({ error }, "Webhook processing error");
    // Non-2xx so the gateway retries transient failures. Retries are safe:
    // creditWalletForOrder is idempotent (already-processed transactions are
    // returned without double-crediting).
    res.status(500).json({ ok: false, error: error.message });
  }
});

// ─── POST /api/wallet/withdraw ──────────────────────────────────
// Withdraw companion earnings

router.post(
  "/withdraw",
  authMiddleware,
  validate(withdrawSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;

      if (user.role !== "companion") {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Only companions can withdraw earnings",
          },
        });
        return;
      }

      const { amount, paymentMethod, paymentDetails } = req.body;

      const result = await WalletService.withdrawEarnings(
        user.id,
        amount,
        paymentMethod,
        paymentDetails,
      );

      res.json({ success: true, data: result });
    } catch (error: any) {
      logger.error({ error, userId: (req as any).user?.id }, "Earnings withdrawal failed");
      res.status(400).json({
        success: false,
        error: {
          code: "WITHDRAWAL_FAILED",
          message: error.message || "Earnings withdrawal failed",
        },
      });
    }
  },
);

// ─── GET /api/wallet/withdrawals ─────────────────────────────────
// Returns paginated withdrawal history for the authenticated companion.

router.get(
  "/withdrawals",
  authMiddleware,
  validateRequest({ query: withdrawalsQuerySchema }),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const { limit, offset } = req.query as unknown as WithdrawalsQuery;
      const result = await WalletService.getWithdrawalHistory(user.id, {
        limit,
        offset,
      });
      res.json({ success: true, data: result });
    } catch (error) {
      logger.error(
        { error, userId: (req as any).user?.id },
        "Failed to fetch withdrawal history",
      );
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to fetch withdrawal history" },
      });
    }
  },
);

export default router;
