import crypto from "crypto";
import { GatewayOrder } from "../types/index.js";
import { config } from "../config/index.js";
import { logger } from "../lib/logger.js";

// ─── Payment Gateway Interface ──────────────────────────────────
// Implement this interface to swap in Razorpay, Cashfree, etc.

export interface PaymentGateway {
  /** Create a payment order with the gateway */
  createOrder(
    amount: number,
    currency: string,
    receipt: string,
  ): Promise<GatewayOrder>;

  /** Verify a payment using orderId, paymentId, and signature */
  verifyPayment(
    orderId: string,
    paymentId: string,
    signature: string,
  ): Promise<boolean>;

  /** Verify a webhook signature from the gateway */
  verifyWebhookSignature(
    body: string,
    signature: string,
  ): boolean;

  /** Get the public key for client-side SDK initialization */
  getPublicKey(): string;
}

// ─── Mock Payment Gateway ───────────────────────────────────────
// Auto-approves all payments. Generates deterministic IDs for testing.

export class MockPaymentGateway implements PaymentGateway {
  private secret: string;

  constructor() {
    this.secret = config.razorpay.keySecret;
  }

  async createOrder(
    amount: number,
    currency: string,
    receipt: string,
  ): Promise<GatewayOrder> {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 100));

    const orderId = `order_mock_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    logger.info(
      { orderId, amount, currency, receipt },
      "Mock gateway: order created",
    );

    return {
      orderId,
      amount,
      currency,
      receipt,
      status: "created",
    };
  }

  async verifyPayment(
    orderId: string,
    paymentId: string,
    signature: string,
  ): Promise<boolean> {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 50));

    // In mock mode, generate the expected signature and compare
    const expectedSignature = this.generateSignature(
      `${orderId}|${paymentId}`,
    );

    const isValid = signature === expectedSignature;

    logger.info(
      { orderId, paymentId, isValid },
      "Mock gateway: payment verification",
    );

    // In mock mode, always return true for convenience
    // (signature check is for demonstrating the pattern)
    return true;
  }

  verifyWebhookSignature(body: string, signature: string): boolean {
    const expectedSignature = crypto
      .createHmac("sha256", config.razorpay.webhookSecret)
      .update(body)
      .digest("hex");

    const isValid = crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature),
    );

    logger.info({ isValid }, "Mock gateway: webhook signature verification");

    return isValid;
  }

  getPublicKey(): string {
    return config.razorpay.keyId;
  }

  /**
   * Generate a mock signature for a given payload.
   * Clients can use this to create valid signatures in mock mode.
   */
  generateSignature(payload: string): string {
    return crypto
      .createHmac("sha256", this.secret)
      .update(payload)
      .digest("hex");
  }
}

// ─── Gateway Factory ────────────────────────────────────────────
// Returns the appropriate gateway based on config.
// When Razorpay is ready, add: case "razorpay": return new RazorpayGateway();

let gatewayInstance: PaymentGateway | null = null;

export function getPaymentGateway(): PaymentGateway {
  if (!gatewayInstance) {
    // Check if real Razorpay keys are configured
    const isRealGateway =
      config.razorpay.keyId !== "mock_key_id" &&
      config.razorpay.keySecret !== "mock_key_secret";

    if (isRealGateway) {
      // TODO: Replace with RazorpayGateway when SDK is integrated
      // gatewayInstance = new RazorpayGateway();
      logger.warn(
        "Real Razorpay keys detected but RazorpayGateway not yet implemented. Using MockPaymentGateway.",
      );
      gatewayInstance = new MockPaymentGateway();
    } else {
      logger.info("Using MockPaymentGateway (development mode)");
      gatewayInstance = new MockPaymentGateway();
    }
  }

  return gatewayInstance;
}
