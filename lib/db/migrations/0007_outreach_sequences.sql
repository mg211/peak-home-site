-- Drip-sequence enrollments for outreach follow-ups
CREATE TABLE IF NOT EXISTS "outreach_sequences" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "business_id" uuid NOT NULL REFERENCES "businesses"("id") ON DELETE CASCADE,
  "contact_id" uuid REFERENCES "contacts"("id") ON DELETE SET NULL,
  "to_email" text,
  "template_key" text NOT NULL,
  "day_offset" integer NOT NULL DEFAULT 0,
  "outreach_step" integer NOT NULL DEFAULT 0,
  "status" text NOT NULL DEFAULT 'active',
  "stopped_reason" text,
  "enrolled_at" timestamp with time zone NOT NULL DEFAULT NOW(),
  "next_send_at" timestamp with time zone NOT NULL DEFAULT NOW(),
  "last_sent_at" timestamp with time zone,
  "updated_at" timestamp with time zone NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "outreach_sequences_due_idx"
  ON "outreach_sequences" ("status", "next_send_at");

CREATE INDEX IF NOT EXISTS "outreach_sequences_business_idx"
  ON "outreach_sequences" ("business_id");
