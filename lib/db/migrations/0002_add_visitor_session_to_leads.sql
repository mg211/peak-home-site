-- Add visitor_id and session_id to the leads table so every lead can be
-- traced back to the tracking_sessions row that produced it. Both columns
-- are nullable UUIDs — existing rows keep NULL and new rows are populated
-- by the track-lead / track-phone handlers when the frontend sends them.

ALTER TABLE "leads" ADD COLUMN "visitor_id" uuid;
--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "session_id" uuid;
--> statement-breakpoint
CREATE INDEX "leads_visitor_id_idx" ON "leads" USING btree ("visitor_id");
--> statement-breakpoint
CREATE INDEX "leads_session_id_idx" ON "leads" USING btree ("session_id");
