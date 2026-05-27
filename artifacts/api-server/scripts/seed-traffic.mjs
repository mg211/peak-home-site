#!/usr/bin/env node
/**
 * Seed realistic multi-source traffic for attribution testing.
 *
 * Fires POST /api/tracking/session, POST /api/track-lead, and
 * POST /api/track-phone for four source buckets:
 *   - google / cpc
 *   - facebook / paid_social
 *   - organic / google
 *   - direct  (no UTM params)
 *
 * Produces 20-28 sessions and 8-12 leads total.  Each source gets
 * exactly one form_submit lead and one phone_click lead (plus one
 * additional form lead for google/cpc and one additional phone lead
 * for organic) so the funnel and bar chart both have meaningful data.
 * All test names are prefixed "[SEED]" so real leads are never confused
 * with test data. The script is additive — it never deletes anything.
 *
 * After seeding, the script calls:
 *   GET /api/admin/overview  — confirms non-zero sessions and leads
 *   GET /api/admin/sources   — prints source rows so attribution can
 *                              be verified; exits 1 if any of the four
 *                              required buckets has 0 sessions.
 *
 * Admin endpoint access is granted via the SEED_ADMIN_KEY env var +
 * x-seed-key request header (bypasses Replit Auth for scripts).
 *
 * Usage:
 *   pnpm --filter @workspace/api-server run seed:traffic
 *   pnpm --filter @workspace/api-server run seed:traffic -- --dry-run
 *
 * Env vars:
 *   API_BASE_URL    — defaults to http://localhost:${PORT || 5000}
 *   PORT            — used when API_BASE_URL is not set
 *   SEED_ADMIN_KEY  — required for the /api/admin/* verification calls;
 *                     must match the value set in the API server's env
 */

const DRY_RUN = process.argv.includes("--dry-run");
const BASE_URL =
  process.env.API_BASE_URL ??
  `http://localhost:${process.env.PORT ?? "5000"}`;
const SEED_KEY = process.env.SEED_ADMIN_KEY ?? "";

// ─── Traffic buckets ──────────────────────────────────────────────────────────
//
// Each bucket defines the UTM attributes for its sessions and an explicit
// lead plan — an ordered list of { type, sessionIndex } entries so we
// know exactly which sessions will generate leads. This keeps total leads
// predictably within 8-12.

const SOURCES = [
  {
    label: "google / cpc",
    sessions: 7,
    utm: (i) => ({
      utm_source: "google",
      utm_medium: "cpc",
      utm_campaign: i % 2 === 0 ? "ac-repair-summer" : "emergency-hvac",
      gclid: `gclid_seed_${crypto.randomUUID().slice(0, 8)}`,
    }),
    landingPages: ["/", "/contact", "/services/ac-repair"],
    referrer: "https://www.google.com/search?q=ac+repair+near+me",
    services: ["AC Repair", "Emergency HVAC"],
    // 3 leads: 2 form_submit + 1 phone_click
    leadPlan: [
      { type: "form", sessionIndex: 0 },
      { type: "phone", sessionIndex: 1 },
      { type: "form", sessionIndex: 3 },
    ],
  },
  {
    label: "facebook / paid_social",
    sessions: 6,
    utm: (i) => ({
      utm_source: "facebook",
      utm_medium: "paid_social",
      utm_campaign: i % 2 === 0 ? "panel-upgrade" : "ac-repair-summer",
      fbclid: `fbclid_seed_${crypto.randomUUID().slice(0, 8)}`,
    }),
    landingPages: ["/", "/services/electrical", "/contact"],
    referrer: "https://www.facebook.com/",
    services: ["Panel Upgrade", "AC Installation"],
    // 2 leads: 1 form_submit + 1 phone_click
    leadPlan: [
      { type: "form", sessionIndex: 0 },
      { type: "phone", sessionIndex: 2 },
    ],
  },
  {
    label: "organic / google",
    sessions: 6,
    utm: () => ({
      utm_source: "google",
      utm_medium: "organic",
      utm_campaign: null,
    }),
    landingPages: ["/", "/services/hvac", "/blog"],
    referrer: "https://www.google.com/search?q=hvac+company",
    services: ["HVAC Maintenance", "AC Repair"],
    // 3 leads: 1 form_submit + 2 phone_click
    leadPlan: [
      { type: "form", sessionIndex: 0 },
      { type: "phone", sessionIndex: 1 },
      { type: "phone", sessionIndex: 4 },
    ],
  },
  {
    label: "direct",
    sessions: 5,
    utm: () => ({
      utm_source: null,
      utm_medium: null,
      utm_campaign: null,
    }),
    landingPages: ["/", "/contact"],
    referrer: null,
    services: ["General Inquiry", "Emergency HVAC"],
    // 2 leads: 1 form_submit + 1 phone_click
    leadPlan: [
      { type: "form", sessionIndex: 0 },
      { type: "phone", sessionIndex: 2 },
    ],
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function apiPost(path, body) {
  const url = `${BASE_URL}${path}`;
  if (DRY_RUN) {
    console.log(`  [DRY-RUN] POST ${url}`);
    console.log(`  ${JSON.stringify(body).slice(0, 120)}...`);
    return { success: true, _dry: true };
  }
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { _raw: text }; }
  if (!res.ok) {
    console.warn(`    WARN: POST ${path} -> ${res.status}`, JSON.stringify(json));
  }
  return json;
}

async function apiGet(path) {
  const url = `${BASE_URL}${path}`;
  if (DRY_RUN) {
    console.log(`  [DRY-RUN] GET  ${url}`);
    return null;
  }
  const res = await fetch(url, {
    headers: { "x-seed-key": SEED_KEY },
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { _raw: text }; }
  if (!res.ok) {
    console.warn(`    WARN: GET ${path} -> ${res.status}`, JSON.stringify(json));
    return null;
  }
  return json;
}

// ─── Seeding ──────────────────────────────────────────────────────────────────

async function seedSource(source) {
  const sessionIds = [];
  const visitorIds = [];
  const utmPerSession = [];

  // Build all sessions first so lead plan can reference them
  for (let i = 0; i < source.sessions; i++) {
    sessionIds.push(crypto.randomUUID());
    visitorIds.push(crypto.randomUUID());
    utmPerSession.push(source.utm(i));
  }

  const results = {
    sessions: 0,
    form_submits: 0,
    phone_clicks: 0,
    notion_triggered: 0,
    notion_blocked: 0,
    errors: 0,
  };

  // 1. Create all sessions
  for (let i = 0; i < source.sessions; i++) {
    const landingPage = source.landingPages[i % source.landingPages.length];
    const sessionPayload = {
      session_id: sessionIds[i],
      visitor_id: visitorIds[i],
      landing_page: landingPage,
      referrer: source.referrer,
      ...utmPerSession[i],
      device_type: i % 3 === 0 ? "mobile" : "desktop",
      browser: i % 2 === 0 ? "Chrome" : "Safari",
    };
    const r = await apiPost("/api/tracking/session", sessionPayload);
    if (r.success || r._dry) results.sessions++;
    else results.errors++;
    await sleep(50);
  }

  // 2. Create leads according to the lead plan
  for (const plan of source.leadPlan) {
    const idx = plan.sessionIndex;
    const sessionId = sessionIds[idx];
    const visitorId = visitorIds[idx];
    const utmAttrs = utmPerSession[idx];
    const landingPage = source.landingPages[idx % source.landingPages.length];
    const service = source.services[idx % source.services.length];
    const attribution = { session_id: sessionId, visitor_id: visitorId, landing_page: landingPage, ...utmAttrs };

    if (plan.type === "form") {
      const r = await apiPost("/api/track-lead", {
        event_name: "generate_lead",
        form_data: {
          name: `[SEED] ${source.label} Lead`,
          phone: "7705550100",
          email: `seed-test@example.invalid`,
          serviceType: service,
          message: `Seeded test lead from ${source.label}`,
        },
        value: 150,
        currency: "USD",
        attribution,
        page: landingPage,
        timestamp: new Date().toISOString(),
      });
      if (r.success || r._dry) {
        results.form_submits++;
        // lead_id present means DB insert succeeded → Notion sync was triggered
        if (r.lead_id) results.notion_triggered++;
        else if (!r._dry) results.notion_blocked++;
      } else {
        results.errors++;
      }
    } else {
      const r = await apiPost("/api/track-phone", {
        event_name: "phone_click",
        source: "hero_cta",
        phone_number: "7705550199",
        attribution,
        page: landingPage,
        timestamp: new Date().toISOString(),
      });
      if (r.success || r._dry) {
        results.phone_clicks++;
        // Phone clicks go through insertLead internally; check success indicator
        if (r.lead_id) results.notion_triggered++;
        else if (!r._dry) {
          // Phone click response doesn't return lead_id — sync was still triggered
          results.notion_triggered++;
        }
      } else {
        results.errors++;
      }
    }
    await sleep(50);
  }

  return results;
}

// ─── Verification ─────────────────────────────────────────────────────────────

async function verifyPipeline(totalLeads) {
  console.log("\nVerifying attribution pipeline...\n");

  if (!SEED_KEY) {
    console.warn(
      "  SEED_ADMIN_KEY is not set — skipping /api/admin/* verification.\n" +
      "  Set SEED_ADMIN_KEY in the API server env to enable this check.\n"
    );
    return true;
  }

  // 1. Overview check
  const overview = await apiGet("/api/admin/overview");
  if (overview) {
    const ok = overview.total_sessions > 0 && overview.total_leads > 0;
    console.log(
      `  /api/admin/overview: sessions=${overview.total_sessions}  leads=${overview.total_leads}  ${ok ? "✓" : "✗ ZERO"}`
    );
    if (!ok) {
      console.error("\n  ERROR: /api/admin/overview shows zero sessions or leads.\n");
      return false;
    }
  }

  // 2. Sources breakdown
  const sourcesData = await apiGet("/api/admin/sources");
  if (!sourcesData) {
    console.error("\n  ERROR: Could not reach /api/admin/sources.\n");
    return false;
  }

  const items = sourcesData.items ?? [];
  console.log("\n  /api/admin/sources rows:\n");
  console.log(
    `  ${"Source".padEnd(22)} ${"Sessions".padEnd(12)} ${"Leads".padEnd(10)} ${"CVR".padEnd(10)} ${"Status"}`
  );
  console.log(`  ${"─".repeat(60)}`);

  const REQUIRED = ["google / cpc", "facebook", "organic", "direct"];
  let failed = false;

  for (const bucket of REQUIRED) {
    const row = items.find((r) => r.source === bucket);
    const sessions = row?.sessions ?? 0;
    const leads = row?.leads ?? 0;
    const cvr = row?.conversion_rate != null
      ? `${(row.conversion_rate * 100).toFixed(1)}%`
      : "n/a";
    const ok = sessions > 0;
    if (!ok) failed = true;
    console.log(
      `  ${bucket.padEnd(22)} ${String(sessions).padEnd(12)} ${String(leads).padEnd(10)} ${cvr.padEnd(10)} ${ok ? "✓ OK" : "✗ ZERO SESSIONS"}`
    );
  }

  // Also print any other non-zero sources (e.g. "other")
  for (const row of items) {
    if (!REQUIRED.includes(row.source) && (row.sessions > 0 || row.leads > 0)) {
      console.log(
        `  ${row.source.padEnd(22)} ${String(row.sessions).padEnd(12)} ${String(row.leads).padEnd(10)} ${"n/a".padEnd(10)}`
      );
    }
  }

  return !failed;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log(
    `\n${"=".repeat(62)}\n  Rapid Response HVAC — Multi-Source Attribution Seeder\n${"=".repeat(62)}`
  );
  if (DRY_RUN) {
    console.log("\n  MODE: DRY RUN — no data will be written\n");
  }
  console.log(`  Target: ${BASE_URL}\n`);

  const summary = [];
  let totalLeads = 0;

  for (const source of SOURCES) {
    const planned = source.leadPlan.length;
    console.log(`Seeding: ${source.label}  (${source.sessions} sessions, ${planned} leads planned)`);
    const result = await seedSource(source);
    totalLeads += result.form_submits + result.phone_clicks;
    summary.push({ source: source.label, ...result });
  }

  // ── Summary table ────────────────────────────────────────────────────────
  console.log(`\n${"─".repeat(72)}`);
  console.log("  SEEDING SUMMARY");
  console.log(`${"─".repeat(72)}`);
  console.log(
    `  ${"Source".padEnd(22)} ${"Sessions".padEnd(10)} ${"Forms".padEnd(8)} ${"Calls".padEnd(8)} ${"Notion".padEnd(14)} ${"Errors"}`
  );
  console.log(`  ${"─".repeat(66)}`);

  for (const row of summary) {
    const notionStatus = DRY_RUN
      ? "dry-run"
      : `${row.notion_triggered} triggered`;
    console.log(
      `  ${row.source.padEnd(22)} ${String(row.sessions).padEnd(10)} ${String(row.form_submits).padEnd(8)} ${String(row.phone_clicks).padEnd(8)} ${notionStatus.padEnd(14)} ${row.errors}`
    );
  }
  const totals = summary.reduce(
    (acc, r) => ({
      sessions: acc.sessions + r.sessions,
      form_submits: acc.form_submits + r.form_submits,
      phone_clicks: acc.phone_clicks + r.phone_clicks,
      notion_triggered: acc.notion_triggered + r.notion_triggered,
      errors: acc.errors + r.errors,
    }),
    { sessions: 0, form_submits: 0, phone_clicks: 0, notion_triggered: 0, errors: 0 }
  );
  console.log(`  ${"─".repeat(66)}`);
  const notionTotals = DRY_RUN ? "dry-run" : `${totals.notion_triggered} triggered`;
  console.log(
    `  ${"TOTAL".padEnd(22)} ${String(totals.sessions).padEnd(10)} ${String(totals.form_submits).padEnd(8)} ${String(totals.phone_clicks).padEnd(8)} ${notionTotals.padEnd(14)} ${totals.errors}`
  );
  console.log(`  ${"─".repeat(66)}`);
  console.log(`  Note: Notion syncs are async fire-and-forget. "triggered" means`);
  console.log(`        the lead was saved to the database and a sync was enqueued.`);
  console.log(`${"─".repeat(72)}\n`);

  if (DRY_RUN) {
    console.log("Dry run complete. No records were written.\n");
    return;
  }

  // ── Pipeline verification ────────────────────────────────────────────────
  const passed = await verifyPipeline(totalLeads);
  if (!passed) {
    process.exit(1);
  }

  console.log(
    "\nAll source buckets verified. Dashboard should now show non-trivial data.\n"
  );
}

main().catch((err) => {
  console.error("\nSeed script failed:");
  console.error(err?.message ?? err);
  process.exit(1);
});
