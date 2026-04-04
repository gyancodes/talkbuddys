import crypto from "crypto";
import Razorpay from "razorpay";
import { GatewayOrder } from "../types/index.js";
import { config } from "../config/index.js";
import { logger } from "../lib/logger.js";

export interface PaymentGateway {
  createOrder(
    amount: number,
    currency: string,
    receipt: string,
  ): Promise<GatewayOrder>;
  verifyPayment(
    orderId: string,
    paymentId: string,
    signature: string,
  ): Promise<boolean>;
  verifyWebhookSignature(body: string, signature: string): boolean;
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
    (error as { error?: { description?: string } }).error?.description
  ) {
    const normalizedError = error as {
      statusCode?: number;
      error?: { description?: string; code?: string };
    };

    return {
      message:
        normalizedError.error?.description || "Payment gateway rejected the order",
      statusCode:
        typeof normalizedError.statusCode === "number"
          ? normalizedError.statusCode
          : 502,
      details: normalizedError.error,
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

export class RazorpayGateway implements PaymentGateway {
  private razorpay: InstanceType<typeof Razorpay>;
  private keySecret: string;

  constructor() {
    if (!config.razorpay.keyId || !config.razorpay.keySecret) {
      throw new Error(
        "Razorpay credentials are missing. Set either test-mode or live Razorpay keys in the server environment.",
      );
    }

    this.keySecret = config.razorpay.keySecret;
    this.razorpay = new Razorpay({
      key_id: config.razorpay.keyId,
      key_secret: this.keySecret,
    });

    logger.info(
      { keyId: `${config.razorpay.keyId.substring(0, 12)}...` },
      "RazorpayGateway initialized",
    );
  }

  async createOrder(
    amount: number,
    currency: string,
    receipt: string,
  ): Promise<GatewayOrder> {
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

let gatewayInstance: PaymentGateway | null = null;

export function getPaymentGateway(): PaymentGateway {
  if (!gatewayInstance) {
    logger.info("Using RazorpayGateway");
    gatewayInstance = new RazorpayGateway();
  }

  return gatewayInstance;
}
