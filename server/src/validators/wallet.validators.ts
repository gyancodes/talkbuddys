import { z } from "zod";

export const createOrderSchema = z.object({
  amount: z
    .number()
    .positive("Amount must be positive")
    .int("Amount must be a whole number in INR"),
});

export const verifyPaymentSchema = z.object({
  orderId: z.string().min(1, "Order ID is required"),
  paymentId: z.string().min(1, "Payment ID is required"),
  signature: z.string().min(1, "Signature is required"),
});

export const transactionsQuerySchema = z.object({
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 50))
    .pipe(z.number().int().min(1).max(100)),
  offset: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 0))
    .pipe(z.number().int().min(0)),
  type: z
    .enum(["credit_purchase", "debit_call", "payout", "bonus", "refund"])
    .optional(),
  status: z.enum(["pending", "success", "failed"]).optional(),
  from: z
    .string()
    .optional()
    .transform((val) => (val ? new Date(val) : undefined)),
  to: z
    .string()
    .optional()
    .transform((val) => (val ? new Date(val) : undefined)),
  sort: z.enum(["asc", "desc"]).optional().default("desc"),
});
