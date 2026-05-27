-- Upgrade tracking_sessions: drop old schema (serial id / text session_id) and
-- recreate with UUID primary key, UUID session_id/visitor_id, browser, ip_address
-- columns, and the required indexes. Data loss is acceptable on dev per task spec.
-- This migration is safe to run on both fresh and pre-existing databases.

DROP TABLE IF EXISTS "tracking_sessions" CASCADE;
--> statement-breakpoint
CREATE TABLE "tracking_sessions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "session_id" uuid NOT NULL,
        "visitor_id" uuid,
        "landing_page" text,
        "referrer" text,
        "utm_source" text,
        "utm_medium" text,
        "utm_campaign" text,
        "gclid" text,
        "fbclid" text,
        "user_agent" text,
        "device_type" text,
        "browser" text,
        "ip_address" text,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        CONSTRAINT "tracking_sessions_session_id_unique" UNIQUE("session_id")
);
--> statement-breakpoint
CREATE INDEX "tracking_sessions_session_id_idx" ON "tracking_sessions" USING btree ("session_id");
--> statement-breakpoint
CREATE INDEX "tracking_sessions_visitor_id_idx" ON "tracking_sessions" USING btree ("visitor_id");
--> statement-breakpoint
CREATE INDEX "tracking_sessions_utm_source_idx" ON "tracking_sessions" USING btree ("utm_source");
--> statement-breakpoint
CREATE INDEX "tracking_sessions_created_at_idx" ON "tracking_sessions" USING btree ("created_at");
