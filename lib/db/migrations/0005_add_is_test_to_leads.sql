-- Flag rows inserted by the test-data seeder so the wipe action can
-- target only seed data and the dashboard can hide them from real
-- lead views.
ALTER TABLE "leads"
  ADD COLUMN IF NOT EXISTS "is_test" boolean NOT NULL DEFAULT false;
