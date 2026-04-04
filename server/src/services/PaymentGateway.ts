import crypto from "crypto";
import Razorpay from "razorpay";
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

export class GatewayError extends Error {
  statusCode: number;
  details?: unknown;

  constructor(message: string, statusCode: number, details?: unknown) {
    super(message);
    this.name = "GatewayError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

function getGatewayErrorMessage(error: unknown): {
  message: string;
  statusCode: number;
  details?: unknown;
} {
  if (
    error &&
    typeof error === "object" &&
    "error" in error &&
    typeof (error as { error?: unknown }).error === "object" &&
    (error as { error?: { description?: string; code?: string } }).error
      ?.description
  ) {
    const normalizedError = error as {
      statusCode?: number;
      error?: { description?: string; code?: string };
    };
    const gatewayError = normalizedError.error;

    return {
      message: gatewayError?.description || "Payment gateway rejected the order",
      statusCode:
        typeof normalizedError.statusCode === "number"
          ? normalizedError.statusCode
          : 502,
      details: gatewayError,
    };
  }

  if (
    error &&
    typeof error === "object" &&
    "response" in error &&
    (error as { response?: { data?: { error?: { description?: string } } } })
      .response?.data?.error?.description
  ) {
    const responseError = (error as {
      response?: { status?: number; data?: { error?: unknown } };
    }).response;

    return {
      message:
        (responseError?.data as { error?: { description?: string } })?.error
          ?.description || "Payment gateway rejected the order",
      statusCode: responseError?.status || 502,
      details: responseError?.data,
    };
  }

  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof (error as { message?: unknown }).message === "string"
  ) {
    return {
      message:
        "Unable to reach the payment gateway right now. Please try again shortly.",
      statusCode: 502,
      details: { message: (error as { message: string }).message },
    };
  }

  return {
    message: "Unable to create a payment order right now. Please try again.",
    statusCode: 502,
    details: error,
  };
}

// ─── Real Razorpay Payment Gateway ──────────────────────────────
// Uses the official Razorpay Node.js SDK for production/test payments.

export class RazorpayGateway implements PaymentGateway {
  private razorpay: InstanceType<typeof Razorpay>;
  private keySecret: string;

  constructor() {
    this.keySecret = config.razorpay.keySecret;

    this.razorpay = new Razorpay({
      key_id: config.razorpay.keyId,
      key_secret: this.keySecret,
    });

    logger.info(
      { keyId: config.razorpay.keyId.substring(0, 12) + "..." },
      "RazorpayGateway initialized",
    );
  }

  async createOrder(
    amount: number,
    currency: string,
    receipt: string,
  ): Promise<GatewayOrder> {
    // Razorpay expects amount in paise (smallest currency subunit)
    // amount param is in INR, so multiply by 100
    const amountInPaise = Math.round(amount * 100);

    let order: { id: string; status?: string };
    try {
      order = (await this.razorpay.orders.create({
        amount: amountInPaise,
        currency,
        receipt,
      })) as { id: string; status?: string };
    } catch (error) {
      const normalized = getGatewayErrorMessage(error);
      logger.error(
        {
          error: normalized.details,
          amount,
          amountInPaise,
          currency,
          receipt,
        },
        "Razorpay order creation failed",
      );
      throw new GatewayError(
        normalized.message,
        normalized.statusCode,
        normalized.details,
      );
    }

    logger.info(
      { orderId: order.id, amount, amountInPaise, currency, receipt },
      "Razorpay order created",
    );

    return {
      orderId: order.id,
      amount,
      currency,
      receipt,
      status: order.status || "created",
    };
  }

  async verifyPayment(
    orderId: string,
    paymentId: string,
    signature: string,
  ): Promise<boolean> {
    // Verify signature using HMAC SHA256 as per Razorpay docs:
    // generated_signature = hmac_sha256(order_id + "|" + razorpay_payment_id, key_secret)
    const body = `${orderId}|${paymentId}`;
    const expectedSignature = crypto
      .createHmac("sha256", this.keySecret)
      .update(body)
      .digest("hex");

    if (signature.length !== expectedSignature.length) {
      logger.warn({ orderId, paymentId }, "Razorpay signature length mismatch");
      return false;
    }

    const isValid = crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature),
    );

    logger.info(
      { orderId, paymentId, isValid },
      "Razorpay payment signature verification",
    );

    return isValid;
  }

  verifyWebhookSignature(body: string, signature: string): boolean {
    const expectedSignature = crypto
      .createHmac("sha256", config.razorpay.webhookSecret)
      .update(body)
      .digest("hex");

    // Webhook signatures can differ in length if invalid, so handle gracefully
    if (signature.length !== expectedSignature.length) {
      logger.warn("Webhook signature length mismatch");
      return false;
    }

    const isValid = crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature),
    );

    logger.info({ isValid }, "Razorpay webhook signature verification");

    return isValid;
  }

  getPublicKey(): string {
    return config.razorpay.keyId;
  }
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

    logger.info(
      { orderId, paymentId },
      "Mock gateway: payment verification (auto-approved)",
    );

    // In mock mode, always return true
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

  generateSignature(payload: string): string {
    return crypto
      .createHmac("sha256", this.secret)
      .update(payload)
      .digest("hex");
  }
}

// ─── Gateway Factory ────────────────────────────────────────────
// Returns the appropriate gateway based on configured keys.

let gatewayInstance: PaymentGateway | null = null;

export function getPaymentGateway(): PaymentGateway {
  if (!gatewayInstance) {
    const isRealGateway =
      config.razorpay.keyId !== "mock_key_id" &&
      config.razorpay.keySecret !== "mock_key_secret";

    if (isRealGateway) {
      logger.info("Using RazorpayGateway (real/test keys detected)");
      gatewayInstance = new RazorpayGateway();
    } else {
      logger.info("Using MockPaymentGateway (development mode — mock keys)");
      gatewayInstance = new MockPaymentGateway();
    }
  }

  return gatewayInstance;
}

