import { useCallback, useEffect, useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@workspace/replit-auth-web";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import PageMeta from "@/components/PageMeta";

/**
 * Admin Lead-Intelligence Dashboard
 * ==================================
 *
 * Six sections, all backed by real Postgres queries via /api/admin/*.
 * Allowlisted-email Replit Auth gates both the UI and every endpoint.
 *
 *   1. Overview KPI cards
 *   2. Live Lead Activity Feed (auto-refresh every 15s)
 *   3. Campaign Attribution
 *   4. Landing Page Performance
 *   5. Recent Sessions
 *   6. Lead Source Breakdown (table + Recharts bar chart)
 */

interface Overview {
  total_leads: number;
  total_sessions: number;
  conversion_rate: number | null;
  phone_click_leads: number;
  form_leads: number;
  top_campaign: string | null;
  top_landing_page: string | null;
}

interface FeedLead {
  id: number;
  created_at: string;
  lead_type: string | null;
  name: string | null;
  phone: string | null;
  service: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  landing_page: string | null;
  page_url: string | null;
  device_type: string | null;
}

interface CampaignRow {
  campaign: string;
  sessions: number;
  total: number;
  form_submits: number;
  phone_clicks: number;
  emergency_clicks: number;
}

interface CampaignSessionRow {
  id: string;
  session_id: string;
  visitor_id: string | null;
  landing_page: string | null;
  device_type: string | null;
  created_at: string;
  lead_count: number;
}

interface LandingPageRow {
  landing_page: string;
  sessions: number;
  leads: number;
  conversion_rate: number | null;
}

interface SessionRow {
  id: number;
  session_id: string;
  landing_page: string | null;
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  device_type: string | null;
  created_at: string;
}

interface SourceRow {
  source: string;
  sessions: number;
  leads: number;
  conversion_rate: number | null;
}

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

/** Append `?trail=<slug>` (or merge into an existing querystring). */
function withTrail(url: string, trail: string | null | undefined): string {
  if (!trail) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}trail=${encodeURIComponent(trail)}`;
}

function Card({
  label,
  value,
}: {
  label: string;
  value: string | number | null;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-2 text-2xl font-black font-barlow truncate">
        {value ?? "—"}
      </div>
    </div>
  );
}

function Section({
  title,
  children,
  right,
}: {
  title: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card shadow-sm">
      <header className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 className="font-barlow text-lg font-bold uppercase tracking-wider">
          {title}
        </h2>
        {right}
      </header>
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
}

function LeadTypeBadge({ type }: { type: string | null }) {
  const t = type ?? "unknown";
  const color =
    t === "form_submit"
      ? "bg-primary/10 text-primary border-primary/30"
      : t === "emergency_click"
      ? "bg-red-500/10 text-red-400 border-red-500/30"
      : t === "phone_click"
      ? "bg-green-500/10 text-green-400 border-green-500/30"
      : "bg-muted text-muted-foreground border-border";
  return (
    <span
      className={`inline-block rounded border px-2 py-0.5 text-xs ${color}`}
    >
      {t}
    </span>
  );
}

interface FunnelRow {
  stage: string;
  total: number;
  phone: number;
  form: number;
  pctOfTop: number;
  dropFromPrev: number | null;
}

/**
 * Build sequential funnel stages from the overview KPIs.
 *
 * The funnel is two true sequential stages:
 *   Sessions  →  Leads (a.k.a. Conversions)
 *
 * The Leads stage stacks Phone vs Form as a breakdown of the same step
 * (they are sibling subsets of Leads — not sequential stages — so they
 * are shown as a stacked composition rather than additional funnel steps,
 * which would imply a misleading sequential drop-off between them).
 *
 * An "Engaged Sessions" stage is intentionally omitted: visitor engagement
 * is not yet tracked in `tracking_sessions`. When that data lands, a
 * third sequential stage can be inserted between Sessions and Leads
 * without changing this component's shape.
 */
function buildFunnel(overview: Overview | null): FunnelRow[] | null {
  if (!overview) return null;
  const sessions = overview.total_sessions;
  const leads = overview.total_leads;
  const top = sessions;
  const stages: FunnelRow[] = [
    {
      stage: "Sessions",
      total: sessions,
      phone: 0,
      form: 0,
      pctOfTop: top > 0 ? sessions / top : 0,
      dropFromPrev: null,
    },
    {
      stage: "Leads",
      total: leads,
      phone: overview.phone_click_leads,
      form: overview.form_leads,
      pctOfTop: top > 0 ? leads / top : 0,
      dropFromPrev: sessions > 0 ? (sessions - leads) / sessions : null,
    },
  ];
  return stages;
}

interface ChartDatum {
  stage: string;
  Sessions: number;
  "Phone Click Leads": number;
  "Form Leads": number;
}

function FunnelChart({ overview }: { overview: Overview | null }) {
  const stages = buildFunnel(overview);
  if (!stages) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        Loading funnel…
      </div>
    );
  }
  if (stages[0].total === 0) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        No traffic yet — funnel will appear once sessions are tracked.
      </div>
    );
  }
  const fmtPct = (n: number) => `${(n * 100).toFixed(1)}%`;
  const chartData = stages.map((s) => ({
    stage: s.stage,
    Sessions: s.stage === "Sessions" ? s.total : 0,
    "Phone Click Leads": s.stage === "Leads" ? s.phone : 0,
    "Form Leads": s.stage === "Leads" ? s.form : 0,
  }));
  return (
    <div className="grid gap-6 p-5 lg:grid-cols-[2fr_1fr]">
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 8, right: 64, bottom: 8, left: 8 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="hsl(var(--border))"
              horizontal={false}
            />
            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
            <YAxis
              type="category"
              dataKey="stage"
              tick={{ fontSize: 12 }}
              width={120}
            />
            <Tooltip
              contentStyle={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
              }}
              formatter={(value: number, name: string) => [value, name]}
            />
            <Bar dataKey="Sessions" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]}>
              <LabelList
                dataKey="Sessions"
                position="right"
                formatter={(v: number) => (v > 0 ? String(v) : "")}
                style={{ fill: "hsl(var(--foreground))", fontSize: 12, fontWeight: 600 }}
              />
            </Bar>
            <Bar
              dataKey="Phone Click Leads"
              stackId="leads"
              fill="hsl(var(--primary) / 0.75)"
            />
            <Bar
              dataKey="Form Leads"
              stackId="leads"
              fill="hsl(var(--primary) / 0.45)"
              radius={[0, 4, 4, 0]}
            >
              <LabelList
                dataKey={(d: ChartDatum) =>
                  d.stage === "Leads"
                    ? d["Phone Click Leads"] + d["Form Leads"]
                    : 0
                }
                position="right"
                formatter={(v: number) => (v > 0 ? String(v) : "")}
                style={{ fill: "hsl(var(--foreground))", fontSize: 12, fontWeight: 600 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="w-full text-sm">
        <thead className="bg-muted/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-4 py-2">Stage</th>
            <th className="px-4 py-2 text-right">Count</th>
            <th className="px-4 py-2 text-right">% of Top</th>
            <th className="px-4 py-2 text-right">Drop-off</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {stages.map((row) => (
            <tr key={row.stage} className="hover:bg-muted/30">
              <td className="px-4 py-2">
                <div className="font-medium">{row.stage}</div>
                {row.stage === "Leads" && row.total > 0 && (
                  <div className="mt-1 text-xs text-muted-foreground">
                    Phone {row.phone} · Form {row.form}
                  </div>
                )}
              </td>
              <td className="px-4 py-2 text-right font-semibold">{row.total}</td>
              <td className="px-4 py-2 text-right text-muted-foreground">
                {fmtPct(row.pctOfTop)}
              </td>
              <td className="px-4 py-2 text-right text-muted-foreground">
                {row.dropFromPrev == null
                  ? "—"
                  : `−${fmtPct(row.dropFromPrev)}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface AdminProps {
  /** Base path for admin endpoints. Demo mode passes "/api/demo/admin". */
  apiBase?: string;
  /** When false, skip the Replit Auth gate entirely (public demo). */
  requireAuth?: boolean;
  /** Optional trail slug — pins every endpoint to one demo visitor. */
  trail?: string | null;
  /** Optional banner shown above the dashboard (e.g. demo notice). */
  bannerText?: string | null;
  /** Href for the "All Leads" tab. */
  leadsHref?: string;
}

export default function Admin({
  apiBase = "/api/admin",
  requireAuth = true,
  trail = null,
  bannerText = null,
  leadsHref = "/admin/leads",
}: AdminProps = {}) {
  const auth = useAuth();
  const isAuthenticated = requireAuth ? auth.isAuthenticated : true;
  const authLoading = requireAuth ? auth.isLoading : false;
  const { login, logout, user } = auth;
  const [overview, setOverview] = useState<Overview | null>(null);
  const [feed, setFeed] = useState<FeedLead[] | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignRow[] | null>(null);
  const [landingPages, setLandingPages] = useState<LandingPageRow[] | null>(
    null,
  );
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [sources, setSources] = useState<SourceRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedCampaign, setExpandedCampaign] = useState<string | null>(null);
  const [campaignSessions, setCampaignSessions] = useState<
    Record<
      string,
      | { status: "loading" }
      | { status: "error" }
      | { status: "loaded"; items: CampaignSessionRow[]; total: number; loadingMore?: boolean }
    >
  >({});
  const [sessionFromDate, setSessionFromDate] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("from") ?? "";
  });
  const [sessionToDate, setSessionToDate] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("to") ?? "";
  });

  // Keep the URL querystring in sync with the drill-down date range so
  // operators can bookmark / share a specific window and the filter survives
  // a page reload.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (sessionFromDate) {
      params.set("from", sessionFromDate);
    } else {
      params.delete("from");
    }
    if (sessionToDate) {
      params.set("to", sessionToDate);
    } else {
      params.delete("to");
    }
    const qs = params.toString();
    const newUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (newUrl !== currentUrl) {
      window.history.replaceState(null, "", newUrl);
    }
  }, [sessionFromDate, sessionToDate]);

  const SESSIONS_PAGE_SIZE = 50;

  const buildSessionsUrl = useCallback(
    (campaign: string, offset = 0) => {
      const params = new URLSearchParams({ utm_campaign: campaign });
      if (sessionFromDate) {
        params.set("from", new Date(sessionFromDate).toISOString());
      }
      if (sessionToDate) {
        // Include the full end-of-day to make the to-date inclusive.
        const to = new Date(sessionToDate);
        to.setHours(23, 59, 59, 999);
        params.set("to", to.toISOString());
      }
      params.set("limit", String(SESSIONS_PAGE_SIZE));
      if (offset > 0) params.set("offset", String(offset));
      if (trail) params.set("trail", trail);
      return `${apiBase}/sessions?${params.toString()}`;
    },
    [sessionFromDate, sessionToDate, apiBase, trail],
  );

  const loadCampaignSessions = useCallback(
    async (campaign: string) => {
      setCampaignSessions((prev) => ({ ...prev, [campaign]: { status: "loading" } }));
      try {
        const result = await fetchJson<{ items: CampaignSessionRow[]; total: number }>(
          buildSessionsUrl(campaign, 0),
        );
        setCampaignSessions((prev) => ({
          ...prev,
          [campaign]: { status: "loaded", items: result.items, total: result.total },
        }));
      } catch {
        setCampaignSessions((prev) => ({ ...prev, [campaign]: { status: "error" } }));
      }
    },
    [buildSessionsUrl],
  );

  const loadMoreCampaignSessions = useCallback(
    async (campaign: string) => {
      const current = campaignSessions[campaign];
      if (!current || current.status !== "loaded" || current.loadingMore) return;
      setCampaignSessions((prev) => {
        const c = prev[campaign];
        if (!c || c.status !== "loaded") return prev;
        return { ...prev, [campaign]: { ...c, loadingMore: true } };
      });
      try {
        const result = await fetchJson<{ items: CampaignSessionRow[]; total: number }>(
          buildSessionsUrl(campaign, current.items.length),
        );
        setCampaignSessions((prev) => {
          const c = prev[campaign];
          if (!c || c.status !== "loaded") return prev;
          return {
            ...prev,
            [campaign]: {
              status: "loaded",
              items: [...c.items, ...result.items],
              total: result.total,
            },
          };
        });
      } catch {
        setCampaignSessions((prev) => {
          const c = prev[campaign];
          if (!c || c.status !== "loaded") return prev;
          return { ...prev, [campaign]: { ...c, loadingMore: false } };
        });
      }
    },
    [buildSessionsUrl, campaignSessions],
  );

  async function toggleCampaign(campaign: string) {
    if (expandedCampaign === campaign) {
      setExpandedCampaign(null);
      return;
    }
    setExpandedCampaign(campaign);
    if (campaignSessions[campaign]?.status === "loaded") return;
    await loadCampaignSessions(campaign);
  }

  // Refetch the currently-expanded campaign's sessions when the date range changes.
  useEffect(() => {
    if (!expandedCampaign) return;
    void loadCampaignSessions(expandedCampaign);
    // Clear cache for other campaigns so the new range applies on next expand.
    setCampaignSessions((prev) => {
      const next: typeof prev = {};
      if (prev[expandedCampaign]) next[expandedCampaign] = prev[expandedCampaign]!;
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionFromDate, sessionToDate]);

  // Initial load + 15s feed poll
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    async function loadOnce() {
      try {
        const [ov, c, lp, s, src] = await Promise.all([
          fetchJson<Overview>(withTrail(`${apiBase}/overview`, trail)),
          fetchJson<{ items: CampaignRow[] }>(withTrail(`${apiBase}/campaigns`, trail)),
          fetchJson<{ items: LandingPageRow[] }>(withTrail(`${apiBase}/landing-pages`, trail)),
          fetchJson<{ items: SessionRow[] }>(withTrail(`${apiBase}/sessions`, trail)),
          fetchJson<{ items: SourceRow[] }>(withTrail(`${apiBase}/sources`, trail)),
        ]);
        if (cancelled) return;
        setOverview(ov);
        setCampaigns(c.items);
        setLandingPages(lp.items);
        setSessions(s.items);
        setSources(src.items);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      }
    }

    async function loadFeed() {
      try {
        const f = await fetchJson<{ items: FeedLead[] }>(withTrail(`${apiBase}/feed`, trail));
        if (!cancelled) setFeed(f.items);
      } catch {
        // Quiet — keep prior data
      }
    }

    void loadOnce();
    void loadFeed();
    const interval = window.setInterval(loadFeed, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [isAuthenticated, apiBase, trail]);

  if (requireAuth && authLoading) {
    return (
      <>
        <PageMeta title="Admin · Rapid Response HVAC" description="Dashboard" noindex />
        <section className="min-h-screen bg-background py-12">
          <div className="container mx-auto">
            <div className="rounded-xl border border-border bg-card p-8 text-center text-muted-foreground">
              Checking sign-in…
            </div>
          </div>
        </section>
      </>
    );
  }

  if (requireAuth && !isAuthenticated) {
    return (
      <>
        <PageMeta title="Admin · Sign in" description="Sign in" noindex />
        <section className="min-h-screen bg-background py-24">
          <div className="container mx-auto max-w-md">
            <div className="rounded-xl border border-border bg-card p-8 text-center shadow-lg">
              <h1 className="font-barlow text-3xl font-black uppercase">
                Admin sign-in required
              </h1>
              <button
                onClick={login}
                className="mt-6 rounded-md bg-primary px-5 py-2.5 font-semibold text-primary-foreground hover:opacity-90"
              >
                Log in
              </button>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageMeta title="Admin · Dashboard · Rapid Response HVAC" description="Lead intelligence" noindex />
      <section className="min-h-screen bg-background py-10">
        <div className="container mx-auto space-y-6">
          {/* Top bar */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-barlow text-4xl font-black uppercase tracking-tight md:text-5xl">
                Lead Intelligence
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Real-time attribution from Postgres. Feed refreshes every 15s.
              </p>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <nav className="flex gap-2">
                <span className="rounded-md border border-primary/40 bg-primary/10 px-3 py-1 text-primary">
                  Overview
                </span>
                <Link
                  href={leadsHref}
                  className="rounded-md border border-border px-3 py-1 hover:bg-muted"
                >
                  All Leads
                </Link>
              </nav>
              {requireAuth && user?.email && <span>Signed in as {user.email}</span>}
              {requireAuth && (
                <button
                  onClick={logout}
                  className="rounded-md border border-border px-3 py-1 hover:bg-muted"
                >
                  Log out
                </button>
              )}
            </div>
          </div>

          {bannerText && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-100/40 px-4 py-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
              {bannerText}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-destructive">
              {error}
            </div>
          )}

          {/* 1. Funnel KPI cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card label="Total Sessions" value={overview?.total_sessions ?? "…"} />
            <Card label="Total Leads" value={overview?.total_leads ?? "…"} />
            <Card
              label="Conversion Rate"
              value={
                overview?.conversion_rate == null
                  ? overview
                    ? "—"
                    : "…"
                  : `${(overview.conversion_rate * 100).toFixed(1)}%`
              }
            />
          </div>

          {/* Secondary KPIs */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Card label="Phone Click Leads" value={overview?.phone_click_leads ?? "…"} />
            <Card label="Form Leads" value={overview?.form_leads ?? "…"} />
            <Card label="Top Campaign" value={overview?.top_campaign ?? "—"} />
            <Card label="Top Landing Page" value={overview?.top_landing_page ?? "—"} />
          </div>

          {/* Acquisition Funnel */}
          <Section title="Acquisition Funnel">
            <FunnelChart overview={overview} />
          </Section>

          {/* 2. Live feed */}
          <Section
            title="Live Lead Activity"
            right={
              <span className="text-xs text-muted-foreground">
                Auto-refresh · 15s
              </span>
            }
          >
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2">Timestamp</th>
                  <th className="px-4 py-2">Event Type</th>
                  <th className="px-4 py-2">Source</th>
                  <th className="px-4 py-2">Medium</th>
                  <th className="px-4 py-2">Campaign</th>
                  <th className="px-4 py-2">Landing Page</th>
                  <th className="px-4 py-2">Device</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(feed ?? []).map((lead) => (
                  <tr key={lead.id} className="hover:bg-muted/30">
                    <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                      {fmtDate(lead.created_at)}
                    </td>
                    <td className="px-4 py-2">
                      <LeadTypeBadge type={lead.lead_type} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-2">
                      {lead.utm_source ?? "direct"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                      {lead.utm_medium ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                      {lead.utm_campaign ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-xs text-muted-foreground">
                      {lead.landing_page ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                      {lead.device_type ?? "—"}
                    </td>
                  </tr>
                ))}
                {feed && feed.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">
                      No leads yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* 3. Campaign attribution */}
            <Section title="Campaign Attribution">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 w-6"></th>
                    <th className="px-4 py-2">Campaign</th>
                    <th className="px-4 py-2 text-right">Sessions</th>
                    <th className="px-4 py-2 text-right">Leads</th>
                    <th className="px-4 py-2 text-right">Phone</th>
                    <th className="px-4 py-2 text-right">Form</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(campaigns ?? []).map((row) => {
                    const isOpen = expandedCampaign === row.campaign;
                    const rowSessions = campaignSessions[row.campaign];
                    return (
                      <>
                        <tr
                          key={row.campaign}
                          className="hover:bg-muted/30 cursor-pointer"
                          onClick={() => toggleCampaign(row.campaign)}
                        >
                          <td className="px-4 py-2 text-muted-foreground select-none">
                            <span className="inline-block transition-transform duration-150" style={{ transform: isOpen ? "rotate(90deg)" : "rotate(0deg)" }}>
                              ▶
                            </span>
                          </td>
                          <td className="px-4 py-2 font-medium">{row.campaign}</td>
                          <td className="px-4 py-2 text-right text-muted-foreground">{row.sessions}</td>
                          <td className="px-4 py-2 text-right font-semibold">{row.total}</td>
                          <td className="px-4 py-2 text-right text-muted-foreground">
                            {row.phone_clicks + row.emergency_clicks}
                          </td>
                          <td className="px-4 py-2 text-right text-muted-foreground">{row.form_submits}</td>
                        </tr>
                        {isOpen && (
                          <tr key={`${row.campaign}-sessions`}>
                            <td colSpan={6} className="p-0 bg-muted/20">
                              {rowSessions?.status === "loading" && (
                                <p className="px-8 py-3 text-xs text-muted-foreground">Loading sessions…</p>
                              )}
                              {rowSessions?.status === "error" && (
                                <p className="px-8 py-3 text-xs text-red-400">Failed to load sessions.</p>
                              )}
                              {rowSessions?.status === "loaded" && (
                                <div className="flex flex-wrap items-center gap-3 px-8 py-2 text-xs text-muted-foreground bg-muted/30 border-b border-border/50">
                                  <span className="font-semibold">
                                    {rowSessions.total > rowSessions.items.length
                                      ? `Showing ${rowSessions.items.length} of ${rowSessions.total} sessions`
                                      : `${rowSessions.items.length} session${rowSessions.items.length === 1 ? "" : "s"}${(sessionFromDate || sessionToDate) ? " in range" : " loaded"}`}
                                  </span>
                                  <label className="flex items-center gap-1">
                                    From
                                    <input
                                      type="date"
                                      value={sessionFromDate}
                                      onChange={(e) => setSessionFromDate(e.target.value)}
                                      className="bg-background border border-border rounded px-2 py-0.5 text-xs"
                                    />
                                  </label>
                                  <label className="flex items-center gap-1">
                                    To
                                    <input
                                      type="date"
                                      value={sessionToDate}
                                      onChange={(e) => setSessionToDate(e.target.value)}
                                      className="bg-background border border-border rounded px-2 py-0.5 text-xs"
                                    />
                                  </label>
                                  {(sessionFromDate || sessionToDate) && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSessionFromDate("");
                                        setSessionToDate("");
                                      }}
                                      className="text-xs underline hover:text-foreground"
                                    >
                                      Clear
                                    </button>
                                  )}
                                </div>
                              )}
                              {rowSessions?.status === "loaded" && rowSessions.items.length === 0 && (
                                <p className="px-8 py-3 text-xs text-muted-foreground">No sessions recorded for this campaign.</p>
                              )}
                              {rowSessions?.status === "loaded" && rowSessions.items.length > 0 && (
                                <>
                                  <table className="w-full text-xs">
                                    <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                                      <tr>
                                        <th className="pl-8 pr-4 py-2">Timestamp</th>
                                        <th className="px-4 py-2">Landing Page</th>
                                        <th className="px-4 py-2">Device</th>
                                        <th className="px-4 py-2 text-right">Leads</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/50">
                                      {rowSessions.items.map((s) => (
                                        <tr key={s.session_id} className="hover:bg-muted/30">
                                          <td className="pl-8 pr-4 py-1.5 text-muted-foreground whitespace-nowrap">{fmtDate(s.created_at)}</td>
                                          <td className="px-4 py-1.5 max-w-[200px] truncate" title={s.landing_page ?? "—"}>{s.landing_page ?? "—"}</td>
                                          <td className="px-4 py-1.5 text-muted-foreground capitalize">{s.device_type ?? "—"}</td>
                                          <td className="px-4 py-1.5 text-right font-semibold">{s.lead_count}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                  {rowSessions.items.length < rowSessions.total && (
                                    <div className="flex justify-center px-8 py-3 bg-muted/20">
                                      <button
                                        type="button"
                                        onClick={() => void loadMoreCampaignSessions(row.campaign)}
                                        disabled={rowSessions.loadingMore}
                                        className="text-xs px-3 py-1.5 rounded border border-border bg-background hover:bg-muted disabled:opacity-50"
                                      >
                                        {rowSessions.loadingMore ? "Loading…" : "Load more"}
                                      </button>
                                    </div>
                                  )}
                                </>
                              )}
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })}
                  {campaigns && campaigns.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                        No campaign data yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </Section>

            {/* 4. Landing page performance */}
            <Section title="Landing Page Performance">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2">Landing Page</th>
                    <th className="px-4 py-2 text-right">Sessions</th>
                    <th className="px-4 py-2 text-right">Leads</th>
                    <th className="px-4 py-2 text-right">CVR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(landingPages ?? []).map((row) => (
                    <tr key={row.landing_page} className="hover:bg-muted/30">
                      <td className="px-4 py-2 text-xs">{row.landing_page}</td>
                      <td className="px-4 py-2 text-right">{row.sessions}</td>
                      <td className="px-4 py-2 text-right">{row.leads}</td>
                      <td className="px-4 py-2 text-right text-muted-foreground">
                        {row.conversion_rate == null
                          ? "—"
                          : `${(row.conversion_rate * 100).toFixed(1)}%`}
                      </td>
                    </tr>
                  ))}
                  {landingPages && landingPages.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                        No traffic captured yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </Section>
          </div>

          {/* 5. Recent sessions */}
          <Section title="Recent Sessions">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2">When</th>
                  <th className="px-4 py-2">Session</th>
                  <th className="px-4 py-2">Landing</th>
                  <th className="px-4 py-2">Source / Medium</th>
                  <th className="px-4 py-2">Device</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(sessions ?? []).map((row) => (
                  <tr key={row.id} className="hover:bg-muted/30">
                    <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                      {fmtDate(row.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 font-mono text-xs">
                      {row.session_id.slice(0, 18)}…
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-xs">
                      {row.landing_page ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2">
                      {row.utm_source ?? "direct"}
                      {row.utm_medium ? ` / ${row.utm_medium}` : ""}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2">
                      {row.device_type ?? "—"}
                    </td>
                  </tr>
                ))}
                {sessions && sessions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                      No sessions tracked yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Section>

          {/* 6. Lead source breakdown */}
          <Section title="Lead Source Breakdown">
            <div className="grid gap-6 p-5 lg:grid-cols-2">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sources ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="source" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                      }}
                    />
                    <Bar dataKey="leads" fill="hsl(var(--primary))" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2">Source</th>
                    <th className="px-4 py-2 text-right">Sessions</th>
                    <th className="px-4 py-2 text-right">Leads</th>
                    <th className="px-4 py-2 text-right">CVR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(sources ?? []).map((row) => (
                    <tr key={row.source} className="hover:bg-muted/30">
                      <td className="px-4 py-2">{row.source}</td>
                      <td className="px-4 py-2 text-right text-muted-foreground">{row.sessions}</td>
                      <td className="px-4 py-2 text-right font-semibold">{row.leads}</td>
                      <td className="px-4 py-2 text-right text-muted-foreground">
                        {row.conversion_rate == null
                          ? "—"
                          : `${(row.conversion_rate * 100).toFixed(1)}%`}
                      </td>
                    </tr>
                  ))}
                  {sources && sources.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                        No source data yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Section>
        </div>
      </section>
    </>
  );
}
