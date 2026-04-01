import type { CreateWalletOrderResponse } from "./api";

export interface RazorpayPaymentSuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: {
    description?: string;
    metadata?: {
      order_id?: string;
      payment_id?: string;
    };
  };
}

interface RazorpayInstance {
  open(): void;
  on(
    event: "payment.failed",
    handler: (response: RazorpayFailureResponse) => void,
  ): void;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpayPaymentSuccessResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
}

interface RazorpayConstructor {
  new (options: RazorpayOptions): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

let razorpayScriptPromise: Promise<RazorpayConstructor> | null = null;

function loadRazorpayCheckoutScript(): Promise<RazorpayConstructor> {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("Razorpay checkout is only available in the browser"),
    );
  }

  if (window.Razorpay) {
    return Promise.resolve(window.Razorpay);
  }

  if (razorpayScriptPromise) {
    return razorpayScriptPromise;
  }

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;

    script.onload = () => {
      if (window.Razorpay) {
        resolve(window.Razorpay);
        return;
      }

      razorpayScriptPromise = null;
      reject(new Error("Razorpay checkout failed to initialize"));
    };

    script.onerror = () => {
      razorpayScriptPromise = null;
      reject(new Error("Unable to load Razorpay checkout"));
    };

    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

export async function openRazorpayCheckout(
  order: CreateWalletOrderResponse,
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  },
): Promise<RazorpayPaymentSuccessResponse> {
  const Razorpay = await loadRazorpayCheckoutScript();

  return new Promise((resolve, reject) => {
    let settled = false;

    const rejectOnce = (error: Error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    const resolveOnce = (response: RazorpayPaymentSuccessResponse) => {
      if (settled) return;
      settled = true;
      resolve(response);
    };

    const checkout = new Razorpay({
      key: order.gatewayConfig.key,
      amount: order.gatewayConfig.amount,
      currency: order.gatewayConfig.currency,
      name: order.gatewayConfig.name,
      description: order.gatewayConfig.description,
      order_id: order.orderId,
      handler: resolveOnce,
      modal: {
        ondismiss: () => rejectOnce(new Error("Payment cancelled by user")),
      },
      prefill,
      theme: {
        color: "#4f46e5",
      },
    });

    checkout.on("payment.failed", (response) => {
      rejectOnce(
        new Error(
          response.error?.description || "Payment failed. Please try again.",
        ),
      );
    });

    checkout.open();
  });
}
