import { z } from "zod";

function optionalDate(value: unknown) {
  if (value === undefined || value === "") return undefined;
  return value;
}

export const createOrderSchema = z.object({
  amount: z
    .coerce.number()
    .positive("Amount must be positive")
    .int("Amount must be a whole number in INR"),
}).strict();

export const verifyPaymentSchema = z.object({
  orderId: z.string().trim().min(1, "Order ID is required").max(128),
  paymentId: z.string().trim().min(1, "Payment ID is required").max(128),
  signature: z.string().trim().min(1, "Signature is required").max(512),
}).strict();

export const transactionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
  type: z
    .enum(["credit_purchase", "debit_call", "payout", "bonus", "refund"])
    .optional(),
  status: z.enum(["pending", "success", "failed"]).optional(),
  from: z.preprocess(optionalDate, z.coerce.date().optional()),
  to: z.preprocess(optionalDate, z.coerce.date().optional()),
  sort: z.enum(["asc", "desc"]).optional().default("desc"),
}).strict();

export const addDemoCoinsSchema = z.object({
  amount: z.coerce.number().int().min(1).max(10000).default(500),
}).strict();

const bankTransferDetailsSchema = z.object({
  accountHolderName: z.string().trim().min(1).max(120),
  bankName: z.string().trim().min(1).max(120),
  accountNumber: z.string().trim().min(9).max(30),
  ifscCode: z.string().trim().min(11).max(11),
});

const upiDetailsSchema = z.object({
  upiId: z.string().trim().min(3).max(100),
});

export const withdrawSchema = z.discriminatedUnion("paymentMethod", [
  z
    .object({
      amount: z.coerce.number().positive("Invalid amount"),
      paymentMethod: z.literal("bank_transfer"),
      paymentDetails: bankTransferDetailsSchema,
    })
    .strict(),
  z
    .object({
      amount: z.coerce.number().positive("Invalid amount"),
      paymentMethod: z.literal("upi"),
      paymentDetails: upiDetailsSchema,
    })
    .strict(),
]);

export const withdrawalsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
}).strict();

export type TransactionsQuery = z.infer<typeof transactionsQuerySchema>;
export type WithdrawalsQuery = z.infer<typeof withdrawalsQuerySchema>;
