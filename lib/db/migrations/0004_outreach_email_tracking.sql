-- Email send + tracking fields for outreach_attempts
ALTER TABLE "outreach_attempts"
  ADD COLUMN IF NOT EXISTS "subject" text,
  ADD COLUMN IF NOT EXISTS "to_email" text,
  ADD COLUMN IF NOT EXISTS "from_email" text,
  ADD COLUMN IF NOT EXISTS "provider" text,
  ADD COLUMN IF NOT EXISTS "provider_message_id" text,
  ADD COLUMN IF NOT EXISTS "opens" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "last_opened_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "bounced_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "bounce_reason" text;

CREATE INDEX IF NOT EXISTS "outreach_provider_msg_id_idx"
  ON "outreach_attempts" ("provider_message_id");

-- Mark contact emails invalid on bounce
ALTER TABLE "contacts"
  ADD COLUMN IF NOT EXISTS "email_valid" boolean NOT NULL DEFAULT TRUE;
