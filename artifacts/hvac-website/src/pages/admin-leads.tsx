import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@workspace/replit-auth-web";
import PageMeta from "@/components/PageMeta";

/**
 * Admin Leads Dashboard
 * ======================
 *
 * Read-only table view of every lead submitted through any form on the site.
 * Loads data from GET /api/admin/leads, newest first.
 *
 * Gated behind Replit Auth. Unauthenticated visitors see a login prompt;
 * the `GET /api/admin/leads` endpoint also returns 401 if the session is
 * missing. The page is marked noindex so search engines won't surface it.
 */

interface Lead {
  id: number;
  name: string | null;
  phone: string | null;
  email: string | null;
  service: string | null;
  message: string | null;
  page_url: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  gclid: string | null;
  fbclid: string | null;
  landing_page: string | null;
  visitor_id: string | null;
  session_id: string | null;
  is_test: boolean | null;
  created_at: string;
}

interface TrackingSession {
  id: string;
  session_id: string;
  visitor_id: string | null;
  landing_page: string | null;
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  gclid: string | null;
  fbclid: string | null;
  user_agent: string | null;
  device_type: string | null;
  browser: string | null;
  ip_address: string | null;
  created_at: string;
}

type SessionState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "loaded"; sessions: TrackingSession[] };

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function Cell({ value }: { value: string | null }) {
  if (!value) return <span className="text-muted-foreground/40">—</span>;
  return <span>{value}</span>;
}

function escapeCSV(value: string | null | undefined): string {
  if (value == null) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCSV(leads: Lead[]) {
  const headers = [
    "Date",
    "Name",
    "Phone",
    "Email",
    "Service",
    "Landing Page",
    "UTM Source",
    "UTM Medium",
    "UTM Campaign",
    "Visitor ID",
    "Session ID",
    "Message",
  ];

  const rows = leads.map((lead) => [
    escapeCSV(formatDate(lead.created_at)),
    escapeCSV(lead.name),
    escapeCSV(lead.phone),
    escapeCSV(lead.email),
    escapeCSV(lead.service),
    escapeCSV(lead.landing_page ?? lead.page_url),
    escapeCSV(lead.utm_source),
    escapeCSV(lead.utm_medium),
    escapeCSV(lead.utm_campaign),
    escapeCSV(lead.visitor_id),
    escapeCSV(lead.session_id),
    escapeCSV(lead.message),
  ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function SessionHistoryPanel({ sessions }: { sessions: TrackingSession[] }) {
  if (sessions.length === 0) {
    return (
      <p className="text-sm text-muted-foreground italic">
        No prior sessions found for this visitor.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
        {sessions.length} session{sessions.length !== 1 ? "s" : ""} — oldest first
      </p>
      <div className="relative">
        <div className="absolute left-2 top-0 bottom-0 w-px bg-border" />
        <ol className="space-y-3 pl-7">
          {sessions.map((session, i) => (
            <li key={session.id} className="relative">
              <div className="absolute -left-5 top-1.5 w-2 h-2 rounded-full bg-primary/70 border border-background" />
              <div className="rounded-lg border border-border bg-card/60 px-3 py-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-medium text-foreground">
                    Session {i + 1}
                  </span>
                  <span className="text-muted-foreground">
                    {formatDate(session.created_at)}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 pt-1">
                  <div>
                    <span className="text-muted-foreground">Page: </span>
                    <span className="text-foreground break-all">
                      {session.landing_page ?? <em className="text-muted-foreground/50">unknown</em>}
                    </span>
                  </div>
                  {session.utm_source && (
                    <div>
                      <span className="text-muted-foreground">Source: </span>
                      <span>{session.utm_source}</span>
                    </div>
                  )}
                  {session.utm_medium && (
                    <div>
                      <span className="text-muted-foreground">Medium: </span>
                      <span>{session.utm_medium}</span>
                    </div>
                  )}
                  {session.utm_campaign && (
                    <div>
                      <span className="text-muted-foreground">Campaign: </span>
                      <span>{session.utm_campaign}</span>
                    </div>
                  )}
                  {session.device_type && (
                    <div>
                      <span className="text-muted-foreground">Device: </span>
                      <span className="capitalize">{session.device_type}</span>
                    </div>
                  )}
                  {session.browser && (
                    <div>
                      <span className="text-muted-foreground">Browser: </span>
                      <span>{session.browser}</span>
                    </div>
                  )}
                  {session.referrer && (
                    <div className="col-span-2 sm:col-span-3">
                      <span className="text-muted-foreground">Referrer: </span>
                      <span className="break-all">{session.referrer}</span>
                    </div>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function LeadRow({
  lead,
  apiBase,
  defaultExpanded = false,
}: {
  lead: Lead;
  apiBase: string;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [sessionState, setSessionState] = useState<SessionState>({ status: "idle" });

  // Auto-load sessions if defaultExpanded (e.g. ?trail= pin)
  useEffect(() => {
    if (!defaultExpanded || sessionState.status !== "idle") return;
    if (!lead.visitor_id) {
      setSessionState({ status: "loaded", sessions: [] });
      return;
    }
    setSessionState({ status: "loading" });
    fetch(`${apiBase}/leads/${lead.id}/sessions`, { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { sessions: TrackingSession[] };
        setSessionState({ status: "loaded", sessions: data.sessions });
      })
      .catch((err) => {
        setSessionState({
          status: "error",
          message: err instanceof Error ? err.message : "Failed to load",
        });
      });
  }, [defaultExpanded, apiBase, lead.id, lead.visitor_id, sessionState.status]);

  async function toggleSessions() {
    if (expanded) {
      setExpanded(false);
      return;
    }
    setExpanded(true);
    if (sessionState.status === "loaded" || sessionState.status === "loading") return;

    if (!lead.visitor_id) {
      setSessionState({ status: "loaded", sessions: [] });
      return;
    }

    setSessionState({ status: "loading" });
    try {
      const res = await fetch(`${apiBase}/leads/${lead.id}/sessions`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { sessions: TrackingSession[] };
      setSessionState({ status: "loaded", sessions: data.sessions });
    } catch (err) {
      setSessionState({
        status: "error",
        message: err instanceof Error ? err.message : "Failed to load",
      });
    }
  }

  const COLS = 13;

  return (
    <>
      <tr className="hover:bg-muted/30 transition-colors">
        <td className="px-4 py-3 whitespace-nowrap">
          <button
            onClick={toggleSessions}
            title={expanded ? "Hide session history" : "Show session history"}
            className="inline-flex items-center justify-center w-6 h-6 rounded border border-border bg-muted/40 hover:bg-primary/10 hover:border-primary/40 transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`transition-transform duration-200 ${expanded ? "rotate-90" : ""}`}
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </td>
        <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
          {formatDate(lead.created_at)}
        </td>
        <td className="px-4 py-3 font-medium whitespace-nowrap">
          <span className="inline-flex items-center gap-2">
            <Cell value={lead.name} />
            {lead.is_test && (
              <span className="px-1.5 py-0.5 text-[10px] uppercase tracking-wider rounded bg-amber-100 text-amber-700 border border-amber-300">
                test
              </span>
            )}
          </span>
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          {lead.phone ? (
            <a
              href={`tel:${lead.phone}`}
              className="text-primary hover:underline"
            >
              {lead.phone}
            </a>
          ) : (
            <Cell value={null} />
          )}
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          <Cell value={lead.email} />
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          {lead.service ? (
            <span className="inline-block px-2 py-0.5 text-xs rounded bg-primary/10 text-primary border border-primary/20">
              {lead.service}
            </span>
          ) : (
            <Cell value={null} />
          )}
        </td>
        <td className="px-4 py-3 whitespace-nowrap text-muted-foreground text-xs">
          <Cell value={lead.landing_page ?? lead.page_url} />
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          <Cell value={lead.utm_source} />
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          <Cell value={lead.utm_medium} />
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          <Cell value={lead.utm_campaign} />
        </td>
        <td className="px-4 py-3 whitespace-nowrap text-xs font-mono">
          {lead.visitor_id ? (
            <span title={lead.visitor_id} className="text-muted-foreground">
              {lead.visitor_id.slice(0, 8)}…
            </span>
          ) : (
            <Cell value={null} />
          )}
        </td>
        <td className="px-4 py-3 whitespace-nowrap text-xs font-mono">
          {lead.session_id ? (
            <span title={lead.session_id} className="text-muted-foreground">
              {lead.session_id.slice(0, 8)}…
            </span>
          ) : (
            <Cell value={null} />
          )}
        </td>
        <td className="px-4 py-3 max-w-xs">
          {lead.message ? (
            <span
              className="text-muted-foreground text-xs line-clamp-2"
              title={lead.message}
            >
              {lead.message}
            </span>
          ) : (
            <Cell value={null} />
          )}
        </td>
      </tr>

      {expanded && (
        <tr className="bg-muted/20">
          <td colSpan={COLS} className="px-6 py-4 border-b border-border">
            {sessionState.status === "loading" && (
              <p className="text-sm text-muted-foreground animate-pulse">
                Loading session history…
              </p>
            )}
            {sessionState.status === "error" && (
              <p className="text-sm text-destructive">
                Failed to load sessions: {sessionState.message}
              </p>
            )}
            {sessionState.status === "loaded" && (
              <SessionHistoryPanel sessions={sessionState.sessions} />
            )}
          </td>
        </tr>
      )}
    </>
  );
}

export interface AdminLeadsProps {
  apiBase?: string;
  requireAuth?: boolean;
  trail?: string | null;
  bannerText?: string | null;
  /** When true, hide the "Seed test data" button. */
  hideSeedButton?: boolean;
  /** Highlight rows whose visitor_id matches this UUID. */
  highlightVisitorId?: string | null;
}

export default function AdminLeads({
  apiBase = "/api/admin",
  requireAuth = true,
  trail = null,
  bannerText = null,
  hideSeedButton = false,
  highlightVisitorId = null,
}: AdminLeadsProps = {}) {
  const auth = useAuth();
  const isAuthenticated = requireAuth ? auth.isAuthenticated : true;
  const authLoading = requireAuth ? auth.isLoading : false;
  const { login, logout, user } = auth;

  const trailQs = trail ? `?trail=${encodeURIComponent(trail)}` : "";
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [serviceFilter, setServiceFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  async function reloadLeads() {
    try {
      setLoading(true);
      const res = await fetch(`${apiBase}/leads${trailQs}`, { credentials: "include" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { leads: Lead[]; count: number };
      setLeads(data.leads);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load leads");
    } finally {
      setLoading(false);
    }
  }

  async function seedTestLeads() {
    if (seeding) return;
    setSeeding(true);
    setSeedMessage(null);
    try {
      const res = await fetch(`${apiBase}/seed-test-leads`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        passed: number;
        failed: number;
        total_leads_after: number;
      };
      setSeedMessage(
        `Seeded ${data.passed}/10 test leads (${data.failed} failed). ${data.total_leads_after} total leads now.`,
      );
      await reloadLeads();
    } catch (err) {
      setSeedMessage(
        `Seed failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      setSeeding(false);
    }
  }

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        const res = await fetch(`${apiBase}/leads${trailQs}`, {
          credentials: "include",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { leads: Lead[]; count: number };
        if (!cancelled) {
          setLeads(data.leads);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load leads");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, apiBase, trailQs]);

  const uniqueServices = useMemo(() => {
    if (!leads) return [];
    const seen = new Set<string>();
    for (const lead of leads) {
      if (lead.service) seen.add(lead.service.toLowerCase());
    }
    return Array.from(seen).sort();
  }, [leads]);

  const uniqueSources = useMemo(() => {
    if (!leads) return [];
    const seen = new Set<string>();
    for (const lead of leads) {
      if (lead.utm_source) seen.add(lead.utm_source.toLowerCase());
    }
    return Array.from(seen).sort();
  }, [leads]);

  const filteredLeads = useMemo(() => {
    if (!leads) return [];
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (serviceFilter && lead.service?.toLowerCase() !== serviceFilter)
        return false;
      if (sourceFilter && lead.utm_source?.toLowerCase() !== sourceFilter)
        return false;
      if (q) {
        const haystack = [lead.name, lead.phone, lead.email, lead.message]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [leads, search, serviceFilter, sourceFilter]);

  const hasActiveFilter = search.trim() !== "" || serviceFilter !== "" || sourceFilter !== "";

  if (requireAuth && authLoading) {
    return (
      <>
        <PageMeta
          title="Admin · Leads · Rapid Response HVAC"
          description="Internal lead dashboard"
          noindex
        />
        <section className="py-12 bg-background min-h-screen">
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
        <PageMeta
          title="Admin · Sign in · Rapid Response HVAC"
          description="Sign in to view leads"
          noindex
        />
        <section className="py-24 bg-background min-h-screen">
          <div className="container mx-auto max-w-md">
            <div className="rounded-xl border border-border bg-card p-8 text-center shadow-lg">
              <h1 className="font-barlow text-3xl font-black uppercase tracking-tight">
                Admin sign-in required
              </h1>
              <p className="text-muted-foreground mt-3 text-sm">
                You need to sign in to view the leads dashboard.
              </p>
              <button
                onClick={login}
                className="mt-6 inline-flex items-center justify-center rounded-md bg-primary text-primary-foreground px-5 py-2.5 font-semibold hover:opacity-90 transition-opacity"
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
      <PageMeta
        title="Admin · Leads · Rapid Response HVAC"
        description="Internal lead dashboard"
        noindex
      />
      <section className="py-12 bg-background min-h-screen">
        <div className="container mx-auto">
          {requireAuth && (
            <div className="flex justify-end mb-4">
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                {user?.email && <span>Signed in as {user.email}</span>}
                <button
                  onClick={logout}
                  className="px-3 py-1 rounded-md border border-border hover:bg-muted transition-colors"
                >
                  Log out
                </button>
              </div>
            </div>
          )}

          {bannerText && (
            <div className="mb-4 rounded-xl border border-amber-400/40 bg-amber-100/40 px-4 py-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
              {bannerText}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
            <div>
              <h1 className="font-barlow text-4xl md:text-5xl font-black uppercase tracking-tight">
                Leads Dashboard
              </h1>
              <p className="text-muted-foreground mt-2">
                Every form submission with full marketing attribution. Newest first.
              </p>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              {!hideSeedButton && (
                <button
                  onClick={seedTestLeads}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-muted transition-colors whitespace-nowrap disabled:opacity-50"
                  title="Insert 10 fake test leads (5 form + 5 phone) tagged is_test=true"
                >
                  {seeding ? "Seeding…" : "Seed test data"}
                </button>
              )}
              {leads ? (
                <span className="px-3 py-1 rounded-full bg-muted border border-border">
                  {leads.length} total leads
                </span>
              ) : null}
            </div>
          </div>

          {leads && leads.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <input
                type="search"
                placeholder="Search name, phone, email, or message…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex-1 min-w-0 rounded-md border border-border bg-card px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              <select
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value)}
                className="rounded-md border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="">All services</option>
                {uniqueServices.map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </select>
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="rounded-md border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="">All sources</option>
                {uniqueSources.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button
                onClick={() => downloadCSV(filteredLeads)}
                className="inline-flex items-center gap-2 rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Download CSV
              </button>
            </div>
          )}

          {seedMessage && (
            <div className="mb-4 rounded-md border border-border bg-muted/30 px-4 py-2 text-sm text-foreground">
              {seedMessage}
            </div>
          )}

          {leads && leads.length > 0 && hasActiveFilter && (
            <div className="flex items-center gap-3 mb-4 text-sm text-muted-foreground">
              <span>
                Showing <strong className="text-foreground">{filteredLeads.length}</strong> of {leads.length} leads
              </span>
              <button
                onClick={() => {
                  setSearch("");
                  setServiceFilter("");
                  setSourceFilter("");
                }}
                className="text-primary hover:underline"
              >
                Clear filters
              </button>
            </div>
          )}

          {loading && (
            <div className="rounded-xl border border-border bg-card p-8 text-center text-muted-foreground">
              Loading leads…
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-6 text-destructive">
              Failed to load leads: {error}
            </div>
          )}

          {leads && leads.length === 0 && !loading && !error && (
            <div className="rounded-xl border border-border bg-card p-12 text-center">
              <p className="text-lg font-semibold">No leads yet</p>
              <p className="text-muted-foreground mt-2 text-sm">
                Submit a form on the site to see it appear here.
              </p>
            </div>
          )}

          {leads && leads.length > 0 && filteredLeads.length === 0 && (
            <div className="rounded-xl border border-border bg-card p-12 text-center">
              <p className="text-lg font-semibold">No matching leads</p>
              <p className="text-muted-foreground mt-2 text-sm">
                Try adjusting your search or filters.
              </p>
            </div>
          )}

          {leads && filteredLeads.length > 0 && (
            <div className="rounded-xl border border-border bg-card overflow-hidden shadow-lg">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-semibold w-10" title="Session history" />
                      <th className="px-4 py-3 font-semibold">When</th>
                      <th className="px-4 py-3 font-semibold">Name</th>
                      <th className="px-4 py-3 font-semibold">Phone</th>
                      <th className="px-4 py-3 font-semibold">Email</th>
                      <th className="px-4 py-3 font-semibold">Service</th>
                      <th className="px-4 py-3 font-semibold">Landing Page</th>
                      <th className="px-4 py-3 font-semibold">Source</th>
                      <th className="px-4 py-3 font-semibold">Medium</th>
                      <th className="px-4 py-3 font-semibold">Campaign</th>
                      <th className="px-4 py-3 font-semibold">Visitor ID</th>
                      <th className="px-4 py-3 font-semibold">Session ID</th>
                      <th className="px-4 py-3 font-semibold">Message</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredLeads.map((lead) => (
                      <LeadRow
                        key={lead.id}
                        lead={lead}
                        apiBase={apiBase}
                        defaultExpanded={
                          !!highlightVisitorId &&
                          lead.visitor_id === highlightVisitorId
                        }
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
