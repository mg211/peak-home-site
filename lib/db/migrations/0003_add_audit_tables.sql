CREATE TABLE "audit_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid NOT NULL,
	"source" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"scheduled_for" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "audits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid NOT NULL,
	"opportunity_score" integer NOT NULL,
	"sub_scores" jsonb NOT NULL,
	"talking_points" jsonb NOT NULL,
	"incubation_difficulty" text,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "businesses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"vertical" text NOT NULL,
	"city" text NOT NULL,
	"state" text DEFAULT 'GA' NOT NULL,
	"msa" text,
	"website_url" text,
	"phone" text,
	"gbp_place_id" text NOT NULL,
	"rating" numeric,
	"review_count" integer,
	"lat" numeric,
	"lng" numeric,
	"pipeline_status" text DEFAULT 'identified' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "businesses_gbp_place_id_unique" UNIQUE("gbp_place_id")
);
--> statement-breakpoint
CREATE TABLE "contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid NOT NULL,
	"first_name" text,
	"last_name" text,
	"role" text,
	"email" text,
	"phone" text,
	"source" text,
	"verified_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "outreach_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid NOT NULL,
	"contact_id" uuid,
	"channel" text,
	"template_key" text,
	"body" text,
	"status" text DEFAULT 'drafted' NOT NULL,
	"sent_at" timestamp with time zone,
	"reply_text" text,
	"reply_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "raw_signals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid NOT NULL,
	"source" text NOT NULL,
	"payload" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "normalized_source" text;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "raw_payload" jsonb;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "visitor_id" uuid;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "session_id" uuid;--> statement-breakpoint
ALTER TABLE "tracking_sessions" ADD COLUMN "normalized_source" text;--> statement-breakpoint
ALTER TABLE "audit_jobs" ADD CONSTRAINT "audit_jobs_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audits" ADD CONSTRAINT "audits_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_attempts" ADD CONSTRAINT "outreach_attempts_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_attempts" ADD CONSTRAINT "outreach_attempts_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "raw_signals" ADD CONSTRAINT "raw_signals_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_jobs_status_scheduled_idx" ON "audit_jobs" USING btree ("status","scheduled_for");--> statement-breakpoint
CREATE INDEX "audits_business_idx" ON "audits" USING btree ("business_id","generated_at");--> statement-breakpoint
CREATE INDEX "audits_score_idx" ON "audits" USING btree ("opportunity_score");--> statement-breakpoint
CREATE INDEX "businesses_vertical_msa_idx" ON "businesses" USING btree ("vertical","msa");--> statement-breakpoint
CREATE INDEX "businesses_pipeline_status_idx" ON "businesses" USING btree ("pipeline_status");--> statement-breakpoint
CREATE INDEX "raw_signals_lookup_idx" ON "raw_signals" USING btree ("business_id","source","fetched_at");