CREATE TABLE "payment_gateway_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wallet_transaction_id" uuid,
	"user_id" text,
	"provider" text DEFAULT 'razorpay' NOT NULL,
	"event_type" text NOT NULL,
	"gateway_order_id" text,
	"gateway_payment_id" text,
	"gateway_signature" text,
	"gateway_status" text,
	"payload" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "wallet_transaction" ADD COLUMN "gateway_provider" text DEFAULT 'razorpay' NOT NULL;--> statement-breakpoint
ALTER TABLE "wallet_transaction" ADD COLUMN "gateway_signature" text;--> statement-breakpoint
ALTER TABLE "wallet_transaction" ADD COLUMN "gateway_currency" text DEFAULT 'INR' NOT NULL;--> statement-breakpoint
ALTER TABLE "wallet_transaction" ADD COLUMN "gateway_amount_subunit" integer;--> statement-breakpoint
ALTER TABLE "wallet_transaction" ADD COLUMN "gateway_receipt" text;--> statement-breakpoint
ALTER TABLE "wallet_transaction" ADD COLUMN "gateway_status" text;--> statement-breakpoint
ALTER TABLE "wallet_transaction" ADD COLUMN "verified_at" timestamp;--> statement-breakpoint
ALTER TABLE "wallet_transaction" ADD COLUMN "failed_at" timestamp;--> statement-breakpoint
ALTER TABLE "payment_gateway_event" ADD CONSTRAINT "payment_gateway_event_wallet_transaction_id_wallet_transaction_id_fk" FOREIGN KEY ("wallet_transaction_id") REFERENCES "public"."wallet_transaction"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_gateway_event" ADD CONSTRAINT "payment_gateway_event_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;