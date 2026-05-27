-- Flag rows inserted by the HVAC sample seeder so test data can be
-- distinguished from real Google Places discoveries and wiped safely.
ALTER TABLE "businesses"
  ADD COLUMN IF NOT EXISTS "is_test" boolean NOT NULL DEFAULT false;

ALTER TABLE "contacts"
  ADD COLUMN IF NOT EXISTS "is_test" boolean NOT NULL DEFAULT false;
