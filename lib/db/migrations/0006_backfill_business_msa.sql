-- Backfill `businesses.msa` for rows inserted before the MSA filter
-- shipped. The dashboard's Metro Atlanta / Augusta filter hides any
-- business whose `msa` column is NULL, so existing rows need a one-time
-- pass keyed off `city`.
--
-- City lists below MUST stay in sync with
-- `artifacts/api-server/src/audit/types.ts` (ATLANTA_CITIES and
-- AUGUSTA_CITIES). New cities are inserted with a freshly inferred MSA
-- via `inferMsa()` at write time; this migration only catches the
-- pre-existing rows that were written before that helper existed.
--
-- Re-running:
--   1. Add the new city to ATLANTA_CITIES or AUGUSTA_CITIES in
--      `artifacts/api-server/src/audit/types.ts`.
--   2. Create a follow-up migration (e.g. `0007_backfill_business_msa.sql`)
--      that mirrors this one but lists ONLY the newly added cities — the
--      `WHERE msa IS NULL` guard keeps it idempotent and ensures rows
--      already correctly bucketed are left alone.
--
-- Rows whose `city` does not match either MSA stay NULL (no false
-- bucketing), matching the behaviour of `inferMsa(city) -> null`.

UPDATE "businesses"
SET "msa" = 'metro_atlanta'
WHERE "msa" IS NULL
  AND lower(trim("city")) IN (
    'atlanta',
    'marietta',
    'alpharetta',
    'roswell',
    'duluth',
    'sandy springs',
    'cumming',
    'norcross',
    'lawrenceville',
    'smyrna',
    'decatur',
    'kennesaw',
    'johns creek',
    'dunwoody',
    'tucker',
    'brookhaven'
  );

UPDATE "businesses"
SET "msa" = 'augusta'
WHERE "msa" IS NULL
  AND lower(trim("city")) IN (
    'augusta',
    'evans',
    'martinez',
    'grovetown',
    'hephzibah',
    'north augusta',
    'fort gordon',
    'harlem',
    'thomson',
    'aiken'
  );
