-- Agora Integration Migration
-- Adds fields needed for Agora video calling system

-- Add priceChat to profile
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "price_chat" integer DEFAULT 0;

-- Add Agora-specific fields to call_session
ALTER TABLE "call_session" ADD COLUMN IF NOT EXISTS "channel_name" text;
ALTER TABLE "call_session" ADD COLUMN IF NOT EXISTS "per_minute_rate" real;
ALTER TABLE "call_session" ADD COLUMN IF NOT EXISTS "total_amount" real;
