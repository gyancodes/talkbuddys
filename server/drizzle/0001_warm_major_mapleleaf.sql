CREATE TYPE "public"."transaction_status" AS ENUM('pending', 'success', 'failed');--> statement-breakpoint
CREATE TYPE "public"."transaction_type" AS ENUM('credit_recharge', 'debit_call', 'payout', 'bonus');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('user', 'companion', 'admin');--> statement-breakpoint
CREATE TYPE "public"."verification_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."wallet_tx_status" AS ENUM('pending', 'success', 'failed');--> statement-breakpoint
CREATE TYPE "public"."wallet_tx_type" AS ENUM('credit_purchase', 'debit_call', 'payout', 'bonus', 'refund');--> statement-breakpoint
CREATE TABLE "review" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"call_session_id" uuid,
	"reviewer_id" text NOT NULL,
	"target_id" text NOT NULL,
	"rating" integer NOT NULL,
	"comment" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transaction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"amount" real NOT NULL,
	"type" "transaction_type" NOT NULL,
	"status" "transaction_status" DEFAULT 'pending' NOT NULL,
	"reference_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallet" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"balance" integer DEFAULT 0 NOT NULL,
	"total_credited" integer DEFAULT 0 NOT NULL,
	"total_debited" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "wallet_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "wallet_transaction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wallet_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"gateway_order_id" text,
	"gateway_payment_id" text,
	"amount_inr" real NOT NULL,
	"credits" integer NOT NULL,
	"type" "wallet_tx_type" NOT NULL,
	"status" "wallet_tx_status" DEFAULT 'pending' NOT NULL,
	"description" text,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "wallet_transaction_gateway_order_id_unique" UNIQUE("gateway_order_id")
);
--> statement-breakpoint
ALTER TABLE "call_session" ADD COLUMN "cost" real;--> statement-breakpoint
ALTER TABLE "call_session" ADD COLUMN "status" "session_state" DEFAULT 'initiated';--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "gender" text;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "languages" text[];--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "interests" text[];--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "dob" timestamp;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "address" text;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "city" text;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "country" text;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "review_count" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "verification_status" "verification_status" DEFAULT 'pending';--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "earnings_total" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "earnings_pending" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "last_seen" timestamp;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "role" "user_role" DEFAULT 'user' NOT NULL;--> statement-breakpoint
ALTER TABLE "review" ADD CONSTRAINT "review_call_session_id_call_session_id_fk" FOREIGN KEY ("call_session_id") REFERENCES "public"."call_session"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review" ADD CONSTRAINT "review_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review" ADD CONSTRAINT "review_target_id_user_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallet" ADD CONSTRAINT "wallet_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallet_transaction" ADD CONSTRAINT "wallet_transaction_wallet_id_wallet_id_fk" FOREIGN KEY ("wallet_id") REFERENCES "public"."wallet"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallet_transaction" ADD CONSTRAINT "wallet_transaction_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;