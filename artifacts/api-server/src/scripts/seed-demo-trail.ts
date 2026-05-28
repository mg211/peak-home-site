/**
 * Seed Demo Trail
 * ================
 *
 * Creates a single canonical multi-touch attribution trail for the public
 * /demo/admin showcase. All rows are tagged `is_test = true`.
 *
 * One synthetic visitor (Sarah Mitchell) is touched across four sessions
 * spanning ten days:
 *
 *   1. Google Ads CPC  → /services/ac-repair      (gclid)        — Day 1
 *   2. Facebook ad     → /services/electrical     (fbclid)       — Day 4
 *   3. Email blast     → /                                       — Day 7
 *   4. Direct          → /contact   → form_submit lead           — Day 10
 *
 *   + one phone_click on the email visit (Day 7) — channel-mid touch.
 *
 * Idempotent: keyed off the visitor_id below. Re-running is a no-op once
 * the trail is present.
 *
 * Trail slug → visitor_id mapping is intentionally hardcoded so links
 * shared in docs and decks ("?trail=demo-abc123") stay stable forever.
 */

import { and, eq, sql } from "drizzle-orm";
import {
  db,
  leadsTable,
  trackingSessionsTable,
} from "@workspace/db";
import { logger } from "../lib/logger";

// Arbitrary stable 32-bit key for the advisory lock — prevents concurrent
// boots from racing on the seed. Chosen at random; not significant.
const DEMO_SEED_ADVISORY_LOCK_KEY = 0x5eed_de_00;

export const DEMO_TRAIL_SLUG = "demo-abc123";
export const DEMO_TRAIL_VISITOR_ID = "d3a51bea-1111-4ddd-9999-7770ab0c0001";

/** Map a public trail slug to the canonical visitor_id UUID. */
export function resolveTrailSlug(slug: string | null | undefined): string | null {
  if (!slug) return null;
  if (slug === DEMO_TRAIL_SLUG) return DEMO_TRAIL_VISITOR_ID;
  return null;
}

const NOW_OFFSETS_DAYS = [10, 7, 4, 1] as const;

function daysAgo(n: number): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d;
}

interface DemoSession {
  session_id: string;
  visitor_id: string;
  landing_page: string;
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  gclid: string | null;
  fbclid: string | null;
  normalized_source: string;
  device_type: string;
  browser: string;
  created_at: Date;
}

const DEMO_SESSIONS: DemoSession[] = [
  {
    session_id: "d3a51bea-1111-4ddd-9999-aaa000000001",
    visitor_id: DEMO_TRAIL_VISITOR_ID,
    landing_page: "/services/ac-repair",
    referrer: "https://www.google.com/",
    utm_source: "google",
    utm_medium: "cpc",
    utm_campaign: "atl_ac_repair_summer",
    gclid: "demo_gclid_aaa111",
    fbclid: null,
    normalized_source: "google_cpc",
    device_type: "mobile",
    browser: "Chrome",
    created_at: daysAgo(NOW_OFFSETS_DAYS[0]),
  },
  {
    session_id: "d3a51bea-1111-4ddd-9999-aaa000000002",
    visitor_id: DEMO_TRAIL_VISITOR_ID,
    landing_page: "/services/electrical",
    referrer: "https://www.facebook.com/",
    utm_source: "facebook",
    utm_medium: "paid_social",
    utm_campaign: "panel_upgrade_retarget",
    gclid: null,
    fbclid: "demo_fbclid_bbb222",
    normalized_source: "facebook_paid",
    device_type: "mobile",
    browser: "Safari",
    created_at: daysAgo(NOW_OFFSETS_DAYS[1]),
  },
  {
    session_id: "d3a51bea-1111-4ddd-9999-aaa000000003",
    visitor_id: DEMO_TRAIL_VISITOR_ID,
    landing_page: "/",
    referrer: "https://mail.google.com/",
    utm_source: "newsletter",
    utm_medium: "email",
    utm_campaign: "june_maintenance_tips",
    gclid: null,
    fbclid: null,
    normalized_source: "email",
    device_type: "desktop",
    browser: "Chrome",
    created_at: daysAgo(NOW_OFFSETS_DAYS[2]),
  },
  {
    session_id: "d3a51bea-1111-4ddd-9999-aaa000000004",
    visitor_id: DEMO_TRAIL_VISITOR_ID,
    landing_page: "/contact",
    referrer: null,
    utm_source: null,
    utm_medium: null,
    utm_campaign: null,
    gclid: null,
    fbclid: null,
    normalized_source: "direct",
    device_type: "desktop",
    browser: "Chrome",
    created_at: daysAgo(NOW_OFFSETS_DAYS[3]),
  },
];

/**
 * Seed (or verify) the canonical demo trail. Returns the number of rows
 * inserted across sessions + leads. Returns 0 on subsequent runs.
 */
export async function seedDemoTrail(): Promise<number> {
  // Wrap the whole seed in one transaction guarded by a Postgres advisory
  // lock so concurrent API boots can't race on the existence check and
  // double-insert the same trail.
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${DEMO_SEED_ADVISORY_LOCK_KEY})`);

    // Re-check guard INSIDE the lock + transaction. Use a quorum: only
    // skip if both demo leads already exist for the canonical visitor.
    // This way partial-seed states from a prior crash get healed.
    const existing = await tx
      .select({ lead_type: leadsTable.lead_type })
      .from(leadsTable)
      .where(
        and(
          eq(leadsTable.visitor_id, DEMO_TRAIL_VISITOR_ID),
          eq(leadsTable.is_test, true),
        ),
      );
    const types = new Set(existing.map((r) => r.lead_type));
    if (types.has("phone_click") && types.has("form_submit")) {
      return 0;
    }

    // Wipe partial state for this visitor so the seed is deterministic.
    if (existing.length > 0) {
      await tx
        .delete(leadsTable)
        .where(
          and(
            eq(leadsTable.visitor_id, DEMO_TRAIL_VISITOR_ID),
            eq(leadsTable.is_test, true),
          ),
        );
    }

    let inserted = 0;

    for (const s of DEMO_SESSIONS) {
      const rows = await tx
        .insert(trackingSessionsTable)
        .values({
          session_id: s.session_id,
          visitor_id: s.visitor_id,
          landing_page: s.landing_page,
          referrer: s.referrer,
          utm_source: s.utm_source,
          utm_medium: s.utm_medium,
          utm_campaign: s.utm_campaign,
          gclid: s.gclid,
          fbclid: s.fbclid,
          normalized_source: s.normalized_source,
          user_agent: "DemoBot/1.0",
          device_type: s.device_type,
          browser: s.browser,
          ip_address: null,
          created_at: s.created_at,
        })
        .onConflictDoNothing({ target: trackingSessionsTable.session_id })
        .returning({ id: trackingSessionsTable.id });
      inserted += rows.length;
    }

    // Phone click on the email visit (session 3 / Day 7)
    const phoneSession = DEMO_SESSIONS[2]!;
    await tx.insert(leadsTable).values({
      name: null,
      phone: "+17705550199",
      email: null,
      service: null,
      message: "Phone click from hero_cta",
      page_url: phoneSession.landing_page,
      utm_source: phoneSession.utm_source,
      utm_medium: phoneSession.utm_medium,
      utm_campaign: phoneSession.utm_campaign,
      gclid: phoneSession.gclid,
      fbclid: phoneSession.fbclid,
      lead_type: "phone_click",
      landing_page: phoneSession.landing_page,
      device_type: phoneSession.device_type,
      normalized_source: phoneSession.normalized_source,
      raw_payload: { demo: true, slug: DEMO_TRAIL_SLUG },
      visitor_id: phoneSession.visitor_id,
      session_id: phoneSession.session_id,
      is_test: true,
      created_at: new Date(phoneSession.created_at.getTime() + 2 * 60 * 1000),
    });
    inserted++;

    // Form submit on the final direct visit (session 4 / Day 1)
    const formSession = DEMO_SESSIONS[3]!;
    await tx.insert(leadsTable).values({
      name: "Sarah Mitchell",
      phone: "+14045550173",
      email: "sarah.mitchell@example.com",
      service: "hvac",
      message:
        "AC stopped cooling overnight — need same-day service if possible. " +
        "Saw your ad last week.",
      page_url: formSession.landing_page,
      utm_source: formSession.utm_source,
      utm_medium: formSession.utm_medium,
      utm_campaign: formSession.utm_campaign,
      gclid: formSession.gclid,
      fbclid: formSession.fbclid,
      lead_type: "form_submit",
      landing_page: formSession.landing_page,
      device_type: formSession.device_type,
      normalized_source: formSession.normalized_source,
      raw_payload: { demo: true, slug: DEMO_TRAIL_SLUG },
      visitor_id: formSession.visitor_id,
      session_id: formSession.session_id,
      is_test: true,
      created_at: new Date(formSession.created_at.getTime() + 5 * 60 * 1000),
    });
    inserted++;

    logger.info(
      { visitor_id: DEMO_TRAIL_VISITOR_ID, inserted },
      "Demo trail seeded",
    );
    return inserted;
  });
}
