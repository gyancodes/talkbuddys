import { Router } from "express";
import { auth } from "../lib/auth.js";
import { logAudit, logSecurity } from "../lib/logger.js";
import { logger } from "../lib/logger.js";
import { WalletService } from "../services/WalletService.js";
import { GatewayError, getPaymentGateway } from "../services/PaymentGateway.js";
import {
  createOrderSchema,
  verifyPaymentSchema,
  transactionsQuerySchema,
} from "../validators/wallet.validators.js";
import type { GatewayWebhookEvent } from "../types/index.js";

const router = Router();

// ─── Auth Middleware ─────────────────────────────────────────────

const requireAuth = async (req: any, res: any, next: any) => {
  try {
    const session = await auth.api.getSession({
      headers: req.headers,
    });

    if (!session) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    req.user = session.user;
    next();
  } catch (error) {
    logger.error({ error }, "Auth middleware error");
    return res.status(401).json({ error: "Unauthorized" });
  }
};

// ─── GET /api/wallet/balance ────────────────────────────────────
// Returns current wallet balance and credit totals.

router.get("/balance", requireAuth, async (req: any, res) => {
  try {
    const balance = await WalletService.getBalance(req.user.id);
    res.json(balance);
  } catch (error) {
    logger.error({ error, userId: req.user?.id }, "Failed to fetch balance");
    res.status(500).json({ error: "Failed to fetch balance" });
  }
});

// ─── GET /api/wallet/summary ────────────────────────────────────
// Returns full wallet summary including balance, totals, and last transaction date.

router.get("/summary", requireAuth, async (req: any, res) => {
  try {
    const summary = await WalletService.getWalletSummary(req.user.id);
    res.json(summary);
  } catch (error) {
    logger.error({ error, userId: req.user?.id }, "Failed to fetch wallet summary");
    res.status(500).json({ error: "Failed to fetch wallet summary" });
  }
});

// ─── POST /api/wallet/create-order ──────────────────────────────
// Creates a payment order via the gateway and records a pending transaction.

router.post("/create-order", requireAuth, async (req: any, res) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      logSecurity("create_order_invalid_input", {
        userId: req.user?.id,
        errors: parsed.error.flatten(),
      });
      return res.status(400).json({
        error: "Invalid input",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const { amount } = parsed.data;
    const result = await WalletService.createOrder(req.user.id, amount);

    logAudit("wallet_order_created", req.user.id, {
      orderId: result.orderId,
      amount,
      credits: result.credits,
    });

    res.json(result);
  } catch (error: any) {
    logger.error({ error, userId: req.user?.id }, "Failed to create order");
    const message = error?.message || "Failed to create order";
    const statusCode =
      error instanceof GatewayError
        ? error.statusCode
        : message.includes("Minimum recharge amount") ||
            message.includes("Maximum recharge amount")
          ? 400
          : 500;

    res.status(statusCode).json({ error: message });
  }
});

// ─── POST /api/wallet/verify-payment ────────────────────────────
// Verifies a payment with the gateway and credits the wallet atomically.

router.post("/verify-payment", requireAuth, async (req: any, res) => {
  try {
    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      logSecurity("verify_payment_invalid_input", {
        userId: req.user?.id,
        errors: parsed.error.flatten(),
      });
      return res.status(400).json({
        error: "Invalid input",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const { orderId, paymentId, signature } = parsed.data;

    const result = await WalletService.verifyPayment(
      req.user.id,
      orderId,
      paymentId,
      signature,
    );

    logAudit("wallet_payment_verified", req.user.id, {
      orderId,
      paymentId,
      credits: result.credits,
      newBalance: result.newBalance,
    });

    res.json(result);
  } catch (error: any) {
    logger.error({ error, userId: req.user?.id }, "Payment verification failed");
    res.status(400).json({
      error: error.message || "Payment verification failed",
    });
  }
});

// ─── GET /api/wallet/transactions ───────────────────────────────
// Returns paginated and filtered transaction history for the authenticated user.

router.get("/transactions", requireAuth, async (req: any, res) => {
  try {
    const parsed = transactionsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Invalid query parameters",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const { limit, offset, type, status, from, to, sort } = parsed.data;
    const result = await WalletService.getTransactions(req.user.id, {
      limit,
      offset,
      type,
      status,
      from,
      to,
      sort,
    });

    res.json(result);
  } catch (error) {
    logger.error(
      { error, userId: req.user?.id },
      "Failed to fetch transactions",
    );
    res.status(500).json({ error: "Failed to fetch transactions" });
  }
});

// ─── POST /api/wallet/add-demo-coins ────────────────────────────
// Adds demo coins to user's wallet for testing purposes.

router.post("/add-demo-coins", requireAuth, async (req: any, res) => {
  try {
    const amount = req.body?.amount || 500; // Default 500 coins
    if (typeof amount !== "number" || amount <= 0 || amount > 10000) {
      return res.status(400).json({
        error: "Invalid amount. Must be between 1 and 10000 coins",
      });
    }

    const result = await WalletService.addDemoCoins(req.user.id, amount);

    logAudit("demo_coins_added", req.user.id, {
      amount,
      newBalance: result.newBalance,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logger.error({ error, userId: req.user?.id }, "Failed to add demo coins");
    res.status(500).json({
      error: error.message || "Failed to add demo coins",
    });
  }
});

// ─── POST /api/wallet/webhook ───────────────────────────────────
// Receives async payment notifications from the payment gateway.
// No auth required — validated via webhook signature.

router.post("/webhook", async (req: any, res) => {
  try {
    const signature = req.headers["x-razorpay-signature"] as string;

    if (!signature) {
      logSecurity("webhook_missing_signature", {
        ip: req.ip,
        headers: Object.keys(req.headers),
      });
      return res.status(400).json({ error: "Missing signature" });
    }

    // Verify webhook signature
    const gateway = getPaymentGateway();
    const rawBody = JSON.stringify(req.body);
    const isValid = gateway.verifyWebhookSignature(rawBody, signature);

    if (!isValid) {
      logSecurity("webhook_invalid_signature", {
        ip: req.ip,
        event: req.body?.event,
      });
      return res.status(401).json({ error: "Invalid signature" });
    }

    // Process the webhook event
    const event = req.body as GatewayWebhookEvent;

    logger.info(
      {
        event: event.event,
        orderId: event.payload?.payment?.entity?.order_id,
        paymentId: event.payload?.payment?.entity?.id,
      },
      "Webhook event received",
    );

    const result = await WalletService.processWebhookEvent(event);

    logAudit("webhook_processed", "system", {
      event: event.event,
      orderId: event.payload?.payment?.entity?.order_id,
      result,
    });

    // Always return 200 to acknowledge receipt (gateway will retry on non-2xx)
    res.json({ ok: true, ...result });
  } catch (error: any) {
    logger.error({ error }, "Webhook processing error");
    // Still return 200 to prevent gateway retries for application errors
    res.json({ ok: true, error: error.message });
  }
});

// ─── POST /api/wallet/withdraw ──────────────────────────────────
// Withdraw companion earnings

router.post("/withdraw", requireAuth, async (req: any, res) => {
  try {
    const { amount, paymentMethod, paymentDetails } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }
    if (!paymentMethod) {
      return res.status(400).json({ error: "Payment method is required" });
    }
    if (!paymentDetails) {
      return res.status(400).json({ error: "Payment details are required" });
    }

    const result = await WalletService.withdrawEarnings(
      req.user.id,
      amount,
      paymentMethod,
      paymentDetails,
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logger.error({ error, userId: req.user?.id }, "Earnings withdrawal failed");
    res.status(400).json({
      error: error.message || "Earnings withdrawal failed",
    });
  }
});

export default router;
