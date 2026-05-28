/**
 * Public Demo Admin Routes
 * =========================
 *
 * Read-only mirror of /api/admin/* with **no authentication**, intended
 * to power the publicly shareable /demo/admin showcase pages. Every query
 * is hard-filtered so real lead and real session data can never leak:
 *
 *   - Leads:    `is_test = true`
 *   - Sessions: visitor_id belongs to a visitor that has ≥1 is_test lead
 *               AND has zero non-test leads. Visitors with any real lead
 *               are excluded entirely, even if they also happen to have a
 *               test lead attached.
 *
 * Endpoints (all under /api/demo/admin/*):
 *   GET  /overview
 *   GET  /feed
 *   GET  /campaigns
 *   GET  /landing-pages
 *   GET  /sessions          (mirrors /api/admin/sessions shape)
 *   GET  /sources
 *   GET  /leads
 *   GET  /leads/:id/sessions
 *   GET  /resolve-trail?slug=<slug>
 *
 * Optional `?trail=<slug>` on any list endpoint pins results to a single
 * canonical demo visitor (resolved server-side via resolveTrailSlug —
 * never trust a client-supplied visitor_id).
 *
 * A small per-IP token bucket guards against casual abuse.
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { and, asc, desc, eq, gte, inArray, lte, sql, type SQL } from "drizzle-orm";
import { db, leadsTable, trackingSessionsTable } from "@workspace/db";
import { logger } from "../lib/logger";
import {
  DEMO_TRAIL_SLUG,
  DEMO_TRAIL_VISITOR_ID,
  resolveTrailSlug,
} from "../scripts/seed-demo-trail";
import {
  NORMALIZED_SOURCE_LABELS,
  type NormalizedSource,
} from "../lib/normalize-source";

const router: IRouter = Router();

// ─── Rate limiter (per-IP token bucket) ──────────────────────────────────────
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 120;
const ipBuckets = new Map<string, { count: number; resetAt: number }>();

router.use("/demo/admin", (req, res, next) => {
  // Set safety headers FIRST so they apply even to 429 / error responses.
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Cache-Control", "no-store");

  const ip =
    (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
    req.socket.remoteAddress ||
    "unknown";
  const now = Date.now();
  const bucket = ipBuckets.get(ip);
  if (!bucket || bucket.resetAt < now) {
    ipBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    bucket.count++;
    if (bucket.count > RATE_LIMIT_MAX) {
      res.status(429).json({ error: "Too many requests" });
      return;
    }
  }
  next();
});

// ─── Demo-visitor scoping ────────────────────────────────────────────────────

/**
 * SQL fragment that resolves to the set of visitor_ids that are "demo
 * visitors" — they have at least one is_test lead AND zero non-test leads.
 * This is the only safe basis for surfacing tracking_sessions rows
 * publicly, because the sessions table has no `is_test` column.
 */
const demoVisitorIdsSql = sql<string>`(
  SELECT DISTINCT visitor_id FROM ${leadsTable}
  WHERE visitor_id IS NOT NULL AND is_test = true
  EXCEPT
  SELECT DISTINCT visitor_id FROM ${leadsTable}
  WHERE visitor_id IS NOT NULL AND is_test = false
)`;

/** Build the WHERE clause for a leads query. */
function leadScope(req: Request): SQL {
  const visitorId = resolveTrailSlug(
    typeof req.query["trail"] === "string" ? req.query["trail"] : null,
  );
  const parts: SQL[] = [eq(leadsTable.is_test, true)];
  if (visitorId) parts.push(eq(leadsTable.visitor_id, visitorId));
  return parts.length === 1 ? parts[0]! : and(...parts)!;
}

/** Build the WHERE clause for a tracking_sessions query. */
function sessionScope(req: Request): SQL {
  const visitorId = resolveTrailSlug(
    typeof req.query["trail"] === "string" ? req.query["trail"] : null,
  );
  const parts: SQL[] = [
    sql`${trackingSessionsTable.visitor_id} IN ${demoVisitorIdsSql}`,
  ];
  if (visitorId) parts.push(eq(trackingSessionsTable.visitor_id, visitorId));
  return parts.length === 1 ? parts[0]! : and(...parts)!;
}

// ─── Overview ────────────────────────────────────────────────────────────────

router.get("/demo/admin/overview", async (req: Request, res: Response) => {
  try {
    const ls = leadScope(req);
    const ss = sessionScope(req);

    const [
      [leadCountRow],
      [sessionCountRow],
      [phoneRow],
      [formRow],
      [topCampaignRow],
      [topLandingRow],
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(leadsTable).where(ls),
      db.select({ count: sql<number>`count(*)::int` }).from(trackingSessionsTable).where(ss),
      db.select({ count: sql<number>`count(*)::int` }).from(leadsTable)
        .where(and(ls, eq(leadsTable.lead_type, "phone_click"))),
      db.select({ count: sql<number>`count(*)::int` }).from(leadsTable)
        .where(and(ls, eq(leadsTable.lead_type, "form_submit"))),
      db.select({
          campaign: sql<string>`coalesce(${leadsTable.utm_campaign}, '(none)')`,
        }).from(leadsTable).where(ls).groupBy(sql`1`).orderBy(sql`count(*) desc`).limit(1),
      db.select({
          landing_page: sql<string>`coalesce(${leadsTable.landing_page}, '(unknown)')`,
        }).from(leadsTable).where(ls).groupBy(sql`1`).orderBy(sql`count(*) desc`).limit(1),
    ]);

    const totalLeads = leadCountRow?.count ?? 0;
    const totalSessions = sessionCountRow?.count ?? 0;
    res.json({
      total_leads: totalLeads,
      total_sessions: totalSessions,
      conversion_rate: totalSessions > 0 ? totalLeads / totalSessions : null,
      phone_click_leads: phoneRow?.count ?? 0,
      form_leads: formRow?.count ?? 0,
      top_campaign: topCampaignRow?.campaign ?? null,
      top_landing_page: topLandingRow?.landing_page ?? null,
    });
  } catch (err) {
    logger.error({ err }, "demo overview failed");
    res.status(500).json({ error: "Failed to load overview" });
  }
});

// ─── Feed ────────────────────────────────────────────────────────────────────

router.get("/demo/admin/feed", async (req: Request, res: Response) => {
  try {
    const items = await db
      .select()
      .from(leadsTable)
      .where(leadScope(req))
      .orderBy(desc(leadsTable.created_at))
      .limit(25);
    res.json({ items });
  } catch (err) {
    logger.error({ err }, "demo feed failed");
    res.status(500).json({ error: "Failed to load feed" });
  }
});

// ─── Campaigns ───────────────────────────────────────────────────────────────

router.get("/demo/admin/campaigns", async (req: Request, res: Response) => {
  try {
    const ls = leadScope(req);
    const ss = sessionScope(req);

    const [leadRows, sessionRows] = await Promise.all([
      db
        .select({
          campaign: sql<string>`coalesce(${leadsTable.utm_campaign}, '(none)')`,
          total: sql<number>`count(*)::int`,
          form_submits: sql<number>`count(*) filter (where ${leadsTable.lead_type} = 'form_submit')::int`,
          phone_clicks: sql<number>`count(*) filter (where ${leadsTable.lead_type} = 'phone_click')::int`,
          emergency_clicks: sql<number>`count(*) filter (where ${leadsTable.lead_type} = 'emergency_click')::int`,
        })
        .from(leadsTable)
        .where(ls)
        .groupBy(sql`1`)
        .orderBy(sql`count(*) desc`),
      db
        .select({
          campaign: sql<string>`coalesce(${trackingSessionsTable.utm_campaign}, '(none)')`,
          sessions: sql<number>`count(*)::int`,
        })
        .from(trackingSessionsTable)
        .where(ss)
        .groupBy(sql`1`),
    ]);

    const map = new Map<string, {
      campaign: string; sessions: number; total: number;
      form_submits: number; phone_clicks: number; emergency_clicks: number;
    }>();
    for (const s of sessionRows) {
      map.set(s.campaign, {
        campaign: s.campaign, sessions: s.sessions,
        total: 0, form_submits: 0, phone_clicks: 0, emergency_clicks: 0,
      });
    }
    for (const l of leadRows) {
      const existing = map.get(l.campaign);
      if (existing) {
        existing.total = l.total;
        existing.form_submits = l.form_submits;
        existing.phone_clicks = l.phone_clicks;
        existing.emergency_clicks = l.emergency_clicks;
      } else {
        map.set(l.campaign, { ...l, sessions: 0 });
      }
    }
    res.json({
      items: Array.from(map.values()).sort((a, b) => b.total - a.total),
    });
  } catch (err) {
    logger.error({ err }, "demo campaigns failed");
    res.status(500).json({ error: "Failed to load campaigns" });
  }
});

// ─── Landing pages ───────────────────────────────────────────────────────────

router.get("/demo/admin/landing-pages", async (req: Request, res: Response) => {
  try {
    const [leadRows, sessionRows] = await Promise.all([
      db
        .select({
          landing_page: sql<string>`coalesce(${leadsTable.landing_page}, '(unknown)')`,
          leads: sql<number>`count(*)::int`,
        })
        .from(leadsTable)
        .where(leadScope(req))
        .groupBy(sql`1`),
      db
        .select({
          landing_page: sql<string>`coalesce(${trackingSessionsTable.landing_page}, '(unknown)')`,
          sessions: sql<number>`count(*)::int`,
        })
        .from(trackingSessionsTable)
        .where(sessionScope(req))
        .groupBy(sql`1`),
    ]);

    const map = new Map<string, { landing_page: string; sessions: number; leads: number }>();
    for (const s of sessionRows) map.set(s.landing_page, { ...s, leads: 0 });
    for (const l of leadRows) {
      const ex = map.get(l.landing_page);
      if (ex) ex.leads = l.leads;
      else map.set(l.landing_page, { landing_page: l.landing_page, sessions: 0, leads: l.leads });
    }
    const items = Array.from(map.values())
      .map((r) => ({ ...r, conversion_rate: r.sessions > 0 ? r.leads / r.sessions : null }))
      .sort((a, b) => b.leads - a.leads || b.sessions - a.sessions);
    res.json({ items });
  } catch (err) {
    logger.error({ err }, "demo landing-pages failed");
    res.status(500).json({ error: "Failed to load landing pages" });
  }
});

// ─── Sessions (mirrors /api/admin/sessions shape) ────────────────────────────

function parseInt32(v: unknown, fallback: number): number {
  if (typeof v !== "string" || v.length === 0) return fallback;
  const n = parseInt(v, 10);
  return isNaN(n) || n < 0 ? fallback : n;
}
function parseDate(v: unknown): Date | undefined {
  if (typeof v !== "string" || v.length === 0) return undefined;
  const d = new Date(v);
  return isNaN(d.getTime()) ? undefined : d;
}

router.get("/demo/admin/sessions", async (req: Request, res: Response) => {
  try {
    const ss = sessionScope(req);
    const campaign = typeof req.query["utm_campaign"] === "string" ? req.query["utm_campaign"] : null;
    const from = parseDate(req.query["from"]);
    const to = parseDate(req.query["to"]);
    if ((req.query["from"] && !from) || (req.query["to"] && !to)) {
      res.status(400).json({ error: "Invalid 'from' or 'to' date (expected ISO string)" });
      return;
    }
    const limit = Math.min(parseInt32(req.query["limit"], 50), 200);
    const offset = parseInt32(req.query["offset"], 0);

    const filters: SQL[] = [ss];
    if (campaign && campaign.length > 0) {
      filters.push(
        campaign === "(none)"
          ? sql`${trackingSessionsTable.utm_campaign} IS NULL`
          : eq(trackingSessionsTable.utm_campaign, campaign),
      );
    }
    if (from) filters.push(gte(trackingSessionsTable.created_at, from));
    if (to) filters.push(lte(trackingSessionsTable.created_at, to));
    const where = filters.length === 1 ? filters[0]! : and(...filters)!;

    const [items, [countRow]] = await Promise.all([
      db
        .select()
        .from(trackingSessionsTable)
        .where(where)
        .orderBy(desc(trackingSessionsTable.created_at))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(trackingSessionsTable)
        .where(where),
    ]);
    res.json({ items, total: countRow?.count ?? 0 });
  } catch (err) {
    logger.error({ err }, "demo sessions failed");
    res.status(500).json({ error: "Failed to load sessions" });
  }
});

// ─── Sources ─────────────────────────────────────────────────────────────────

const ALL_NORMALIZED_SOURCES: NormalizedSource[] = [
  "google_cpc",
  "facebook_paid",
  "tiktok_paid",
  "organic",
  "email",
  "referral",
  "direct",
  "other",
];

router.get("/demo/admin/sources", async (req: Request, res: Response) => {
  try {
    const [leadRows, sessionRows] = await Promise.all([
      db
        .select({
          normalized_source: leadsTable.normalized_source,
          leads: sql<number>`count(*)::int`,
        })
        .from(leadsTable)
        .where(leadScope(req))
        .groupBy(leadsTable.normalized_source),
      db
        .select({
          normalized_source: trackingSessionsTable.normalized_source,
          sessions: sql<number>`count(*)::int`,
        })
        .from(trackingSessionsTable)
        .where(sessionScope(req))
        .groupBy(trackingSessionsTable.normalized_source),
    ]);

    const buckets = new Map<string, { source: string; label: string; sessions: number; leads: number }>();
    for (const src of ALL_NORMALIZED_SOURCES) {
      buckets.set(src, { source: src, label: NORMALIZED_SOURCE_LABELS[src], sessions: 0, leads: 0 });
    }
    for (const s of sessionRows) {
      const k = s.normalized_source ?? "direct";
      const row = buckets.get(k) ?? buckets.get("other")!;
      row.sessions += s.sessions;
    }
    for (const l of leadRows) {
      const k = l.normalized_source ?? "direct";
      const row = buckets.get(k) ?? buckets.get("other")!;
      row.leads += l.leads;
    }
    const items = Array.from(buckets.values())
      .filter((r) => r.source !== "other" || r.sessions + r.leads > 0)
      .map((r) => ({ ...r, conversion_rate: r.sessions > 0 ? r.leads / r.sessions : null }));
    res.json({ items });
  } catch (err) {
    logger.error({ err }, "demo sources failed");
    res.status(500).json({ error: "Failed to load sources" });
  }
});

// ─── Leads list ──────────────────────────────────────────────────────────────

router.get("/demo/admin/leads", async (req: Request, res: Response) => {
  try {
    const leads = await db
      .select()
      .from(leadsTable)
      .where(leadScope(req))
      .orderBy(desc(leadsTable.created_at));
    res.json({ count: leads.length, leads });
  } catch (err) {
    logger.error({ err }, "demo leads failed");
    res.status(500).json({ error: "Failed to load leads" });
  }
});

// ─── Lead session history ────────────────────────────────────────────────────

router.get("/demo/admin/leads/:id/sessions", async (req: Request, res: Response) => {
  const id = parseInt(req.params["id"] as string, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid lead id" });
    return;
  }
  try {
    const [lead] = await db
      .select()
      .from(leadsTable)
      .where(and(eq(leadsTable.id, id), eq(leadsTable.is_test, true)));
    if (!lead) {
      res.status(404).json({ error: "Lead not found" });
      return;
    }
    if (!lead.visitor_id) {
      res.json({ sessions: [], visitor_id: null });
      return;
    }

    // Hard guard: visitor must be a pure demo visitor (no real leads).
    const realLead = await db
      .select({ id: leadsTable.id })
      .from(leadsTable)
      .where(and(eq(leadsTable.visitor_id, lead.visitor_id), eq(leadsTable.is_test, false)))
      .limit(1);
    if (realLead.length > 0) {
      res.json({ sessions: [], visitor_id: lead.visitor_id });
      return;
    }

    const sessions = await db
      .select()
      .from(trackingSessionsTable)
      .where(
        and(
          eq(trackingSessionsTable.visitor_id, lead.visitor_id),
          sql`${trackingSessionsTable.visitor_id} IN ${demoVisitorIdsSql}`,
        ),
      )
      .orderBy(asc(trackingSessionsTable.created_at));
    res.json({ sessions, visitor_id: lead.visitor_id });
  } catch (err) {
    logger.error({ err, leadId: id }, "demo lead sessions failed");
    res.status(500).json({ error: "Failed to load session history" });
  }
});

// ─── Trail resolution ────────────────────────────────────────────────────────

router.get("/demo/admin/resolve-trail", (req: Request, res: Response) => {
  const slug = typeof req.query["slug"] === "string" ? req.query["slug"] : null;
  const visitorId = resolveTrailSlug(slug);
  if (!visitorId) {
    res.status(404).json({ error: "Unknown trail" });
    return;
  }
  res.json({
    slug,
    visitor_id: visitorId,
    canonical_slug: DEMO_TRAIL_SLUG,
    canonical_visitor_id: DEMO_TRAIL_VISITOR_ID,
  });
});

// Silence unused-import warning for `inArray` (kept for future extension).
void inArray;

export default router;
