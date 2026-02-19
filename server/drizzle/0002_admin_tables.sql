-- Admin Dashboard Migration
-- Adds user_status enum, payout_status enum, and admin-specific tables

-- New enums
DO $$ BEGIN
  CREATE TYPE "user_status" AS ENUM ('active', 'suspended', 'banned');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "payout_status" AS ENUM ('pending', 'processing', 'completed', 'failed');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- Add status column to user table
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "status" "user_status" NOT NULL DEFAULT 'active';

-- Audit log table
CREATE TABLE IF NOT EXISTS "audit_log" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "admin_id" text NOT NULL REFERENCES "user"("id"),
  "action" text NOT NULL,
  "target_type" text NOT NULL,
  "target_id" text,
  "details" jsonb,
  "ip_address" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);

-- Verification document table
CREATE TABLE IF NOT EXISTS "verification_document" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "document_type" text NOT NULL,
  "document_url" text NOT NULL,
  "status" "verification_status" NOT NULL DEFAULT 'pending',
  "reviewed_by" text REFERENCES "user"("id"),
  "review_notes" text,
  "expires_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Payout table
CREATE TABLE IF NOT EXISTS "payout" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "companion_id" text NOT NULL REFERENCES "user"("id"),
  "amount" real NOT NULL,
  "status" "payout_status" NOT NULL DEFAULT 'pending',
  "payment_method" text,
  "payment_details" jsonb,
  "processed_by" text REFERENCES "user"("id"),
  "processed_at" timestamp,
  "reference_id" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);

-- Admin settings table
CREATE TABLE IF NOT EXISTS "admin_settings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "key" text NOT NULL UNIQUE,
  "value" jsonb NOT NULL,
  "updated_by" text REFERENCES "user"("id"),
  "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS "idx_audit_log_admin_id" ON "audit_log" ("admin_id");
CREATE INDEX IF NOT EXISTS "idx_audit_log_target" ON "audit_log" ("target_type", "target_id");
CREATE INDEX IF NOT EXISTS "idx_audit_log_created_at" ON "audit_log" ("created_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_verification_doc_user_id" ON "verification_document" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_verification_doc_status" ON "verification_document" ("status");
CREATE INDEX IF NOT EXISTS "idx_payout_companion_id" ON "payout" ("companion_id");
CREATE INDEX IF NOT EXISTS "idx_payout_status" ON "payout" ("status");
CREATE INDEX IF NOT EXISTS "idx_user_status" ON "user" ("status");
CREATE INDEX IF NOT EXISTS "idx_user_role" ON "user" ("role");
CREATE INDEX IF NOT EXISTS "idx_call_session_caller" ON "call_session" ("caller_id");
CREATE INDEX IF NOT EXISTS "idx_call_session_callee" ON "call_session" ("callee_id");
CREATE INDEX IF NOT EXISTS "idx_call_session_state" ON "call_session" ("state");
CREATE INDEX IF NOT EXISTS "idx_call_session_start_time" ON "call_session" ("start_time" DESC);
CREATE INDEX IF NOT EXISTS "idx_transaction_user_id" ON "transaction" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_transaction_created_at" ON "transaction" ("created_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_wallet_tx_user_id" ON "wallet_transaction" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_wallet_tx_created_at" ON "wallet_transaction" ("created_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_profile_verification_status" ON "profile" ("verification_status");

-- Seed default admin settings
INSERT INTO "admin_settings" ("key", "value") VALUES
  ('commission_rate', '{"value": 20, "unit": "percent"}'::jsonb),
  ('min_payout_amount', '{"value": 500, "unit": "INR"}'::jsonb),
  ('session_timeout_seconds', '{"value": 60}'::jsonb),
  ('max_session_duration_seconds', '{"value": 3600}'::jsonb)
ON CONFLICT ("key") DO NOTHING;
