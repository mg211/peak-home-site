import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  api,
  VERTICALS,
  MSAS,
  MSA_LABELS,
  PIPELINE_STATUSES,
  type BusinessListItem,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

function scoreColor(s: number | null | undefined): string {
  if (s == null) return "bg-muted text-muted-foreground";
  if (s >= 70) return "bg-emerald-500 text-white";
  if (s >= 40) return "bg-amber-500 text-white";
  return "bg-rose-500 text-white";
}

const SUB_SCORE_KEYS = [
  "visibility",
  "conversion",
  "paid_social",
  "paid_search",
  "tracking",
  "reputation",
] as const;

const SUB_SCORE_LABEL: Record<string, string> = {
  visibility: "Vis",
  conversion: "Cnv",
  paid_social: "Soc",
  paid_search: "Srch",
  tracking: "Trk",
  reputation: "Rep",
};

function chipColor(v: number | null | undefined): string {
  if (v == null) return "bg-muted text-muted-foreground";
  if (v >= 70) return "bg-rose-100 text-rose-700 border border-rose-300";
  if (v >= 40) return "bg-amber-100 text-amber-700 border border-amber-300";
  return "bg-emerald-100 text-emerald-700 border border-emerald-300";
}

export default function DashboardPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [vertical, setVertical] = useState<string>("all");
  const [msa, setMsa] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [minScore, setMinScore] = useState<number>(0);
  const [minRating, setMinRating] = useState<number>(0);
  const [trackingMissing, setTrackingMissing] = useState<boolean>(false);
  const [adsDetected, setAdsDetected] = useState<boolean>(false);
  const [discoverVertical, setDiscoverVertical] = useState<string>("hvac");
  const [discoverCity, setDiscoverCity] = useState<string>("Atlanta");
  const [discoverLimit, setDiscoverLimit] = useState<number>(20);

  const query = useQuery({
    queryKey: [
      "businesses",
      vertical,
      msa,
      status,
      minScore,
      minRating,
      trackingMissing,
      adsDetected,
    ],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (vertical !== "all") qs.set("vertical", vertical);
      if (msa !== "all") qs.set("msa", msa);
      if (status !== "all") qs.set("status", status);
      if (minScore > 0) qs.set("min_score", String(minScore));
      if (minRating > 0) qs.set("min_rating", String(minRating));
      if (trackingMissing) qs.set("tracking_missing", "1");
      if (adsDetected) qs.set("ads_detected", "1");
      return api.get<{ items: BusinessListItem[] }>(
        `/audit/businesses?${qs.toString()}`,
      );
    },
    // While any row has queued/running jobs, poll every 4s so the operator
    // sees scores fill in as the worker finishes signals + scoring.
    refetchInterval: (q) => {
      const data = q.state.data as { items?: BusinessListItem[] } | undefined;
      const pending = data?.items?.some(
        (b) => b.jobs.queued > 0 || b.jobs.running > 0,
      );
      return pending ? 4000 : false;
    },
  });

  const discover = useMutation({
    mutationFn: () =>
      api.post<{ discovered: number; configured: boolean }>("/audit/discover", {
        vertical: discoverVertical,
        city: discoverCity,
        limit: discoverLimit,
      }),
    onSuccess: (r) => {
      toast({
        title: `Discovered ${r.discovered} businesses`,
        description: r.configured
          ? "Audit jobs enqueued"
          : "GOOGLE_PLACES_API_KEY not set — no real results",
      });
      qc.invalidateQueries({ queryKey: ["businesses"] });
    },
    onError: (e: Error) =>
      toast({
        title: "Discover failed",
        description: e.message,
        variant: "destructive",
      }),
  });

  // ── Seed-all progress (background job + polling) ────────────────────
  type SeedLeg = {
    msa: string;
    vertical: string;
    status: "pending" | "running" | "done" | "failed" | "cancelled";
    discovered: number;
    error?: string;
    started_at?: string;
    finished_at?: string;
  };
  type SeedJob = {
    id: string;
    state: "running" | "done" | "cancelled";
    created_at: string;
    finished_at?: string;
    configured: boolean;
    limit: number;
    legs: SeedLeg[];
    cancelled: boolean;
    total_discovered: number;
  };

  const [seedJobId, setSeedJobId] = useState<string | null>(null);
  const lastToastedJobRef = useRef<string | null>(null);

  const startSeed = useMutation({
    mutationFn: () =>
      api.post<SeedJob>("/audit/discover/seed-all", { limit: discoverLimit }),
    onSuccess: (j) => {
      setSeedJobId(j.id);
      lastToastedJobRef.current = null;
      if (!j.configured) {
        toast({
          title: "Seeding started",
          description:
            "GOOGLE_PLACES_API_KEY not set — legs will return zero results",
        });
      }
    },
    onError: (e: Error) =>
      toast({
        title: "Seed failed to start",
        description: e.message,
        variant: "destructive",
      }),
  });

  const seedJobQuery = useQuery({
    queryKey: ["seed-job", seedJobId],
    enabled: !!seedJobId,
    queryFn: () => api.get<SeedJob>(`/audit/discover/seed-all/${seedJobId}`),
    refetchInterval: (q) => {
      const d = q.state.data as SeedJob | undefined;
      return d && d.state === "running" ? 1000 : false;
    },
  });

  const cancelSeed = useMutation({
    mutationFn: () =>
      api.post<SeedJob>(
        `/audit/discover/seed-all/${seedJobId}/cancel`,
        {},
      ),
    onSuccess: (j) => {
      qc.setQueryData(["seed-job", seedJobId], j);
    },
  });

  const retryLeg = useMutation({
    mutationFn: (leg: { msa: string; vertical: string }) =>
      api.post<SeedJob>(
        `/audit/discover/seed-all/${seedJobId}/legs/${leg.msa}/${leg.vertical}/retry`,
        {},
      ),
    onSuccess: (j, vars) => {
      qc.setQueryData(["seed-job", seedJobId], j);
      const updated = j.legs.find(
        (l) => l.msa === vars.msa && l.vertical === vars.vertical,
      );
      if (updated?.error) {
        toast({
          title: `${vars.msa} · ${vars.vertical} retry failed`,
          description: updated.error,
          variant: "destructive",
        });
      } else if (updated) {
        toast({
          title: `${vars.msa} · ${vars.vertical} retried`,
          description: `Discovered ${updated.discovered} businesses`,
        });
        qc.invalidateQueries({ queryKey: ["businesses"] });
      }
    },
    onError: (e: Error) =>
      toast({
        title: "Retry failed",
        description: e.message,
        variant: "destructive",
      }),
  });

  const seedSampleHvac = useMutation({
    mutationFn: () =>
      api.post<{ inserted: number; skipped: number; total: number }>(
        "/audit/admin/seed-sample-hvac",
        {},
      ),
    onSuccess: (r) => {
      toast({
        title: `Sample HVAC seeded`,
        description: `Inserted ${r.inserted}, skipped ${r.skipped} (already present). ${r.total} test rows total.`,
      });
      qc.invalidateQueries({ queryKey: ["businesses"] });
    },
    onError: (e: Error) =>
      toast({
        title: "Seed sample HVAC failed",
        description: e.message,
        variant: "destructive",
      }),
  });

  const cancelLeg = useMutation({
    mutationFn: (leg: { msa: string; vertical: string }) =>
      api.post<SeedJob>(
        `/audit/discover/seed-all/${seedJobId}/legs/${leg.msa}/${leg.vertical}/cancel`,
        {},
      ),
    onSuccess: (j) => {
      qc.setQueryData(["seed-job", seedJobId], j);
    },
  });

  const seedJob = seedJobQuery.data;
  const seedDone = seedJob?.legs.filter((l) =>
    ["done", "failed", "cancelled"].includes(l.status),
  ).length ?? 0;
  const seedFailed = seedJob?.legs.filter((l) => l.status === "failed") ?? [];
  const seedRunningLeg = seedJob?.legs.find((l) => l.status === "running");
  const seedInProgress =
    startSeed.isPending || seedJob?.state === "running";

  // When the job finishes, refresh the businesses list + show a summary
  // toast (once per job).
  useEffect(() => {
    if (!seedJob || seedJob.state === "running") return;
    if (lastToastedJobRef.current === seedJob.id) return;
    lastToastedJobRef.current = seedJob.id;
    qc.invalidateQueries({ queryKey: ["businesses"] });
    const failed = seedJob.legs.filter((l) => l.status === "failed").length;
    toast({
      title:
        seedJob.state === "cancelled"
          ? `Seed cancelled — ${seedJob.total_discovered} businesses`
          : `Seeded ${seedJob.total_discovered} businesses across ${seedJob.legs.length} legs`,
      description:
        failed > 0
          ? `${failed} leg(s) failed — see list below`
          : seedJob.configured
            ? "Audit jobs enqueued"
            : "GOOGLE_PLACES_API_KEY not set — no real results",
      variant: failed > 0 ? "destructive" : "default",
    });
  }, [seedJob, qc, toast]);

  const rows = query.data?.items ?? [];
  const stats = useMemo(() => {
    const total = rows.length;
    const scored = rows.filter((b) => b.latest_audit != null).length;
    const hot = rows.filter(
      (b) => (b.latest_audit?.opportunity_score ?? 0) >= 70,
    ).length;
    return { total, scored, hot };
  }, [rows]);

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Audit & Lead Incubation</h1>
          <p className="text-sm text-muted-foreground">
            Zillow-style visibility scoring for Metro Atlanta / Augusta home services
          </p>
        </div>
        <a href="/api/logout" className="text-sm text-muted-foreground hover:underline">
          Sign out
        </a>
      </header>

      <Card className="p-4 space-y-3">
        <h2 className="font-semibold">Discover businesses</h2>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Vertical</label>
            <Select value={discoverVertical} onValueChange={setDiscoverVertical}>
              <SelectTrigger className="w-40" data-testid="select-discover-vertical">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VERTICALS.map((v) => (
                  <SelectItem key={v} value={v}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">City</label>
            <Input
              value={discoverCity}
              onChange={(e) => setDiscoverCity(e.target.value)}
              className="w-48"
              data-testid="input-discover-city"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Limit</label>
            <Input
              type="number"
              value={discoverLimit}
              onChange={(e) => setDiscoverLimit(Number(e.target.value))}
              className="w-24"
              data-testid="input-discover-limit"
            />
          </div>
          <Button
            onClick={() => discover.mutate()}
            disabled={discover.isPending}
            data-testid="button-discover"
          >
            {discover.isPending ? "Discovering…" : "Discover"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => startSeed.mutate()}
            disabled={seedInProgress}
            data-testid="button-seed-all"
            title="Run discovery across all 12 verticals in Atlanta + Augusta"
          >
            {seedInProgress ? "Seeding…" : "Seed Atlanta + Augusta"}
          </Button>
          {seedJob?.state === "running" && (
            <Button
              type="button"
              variant="outline"
              onClick={() => cancelSeed.mutate()}
              disabled={cancelSeed.isPending || seedJob.cancelled}
              data-testid="button-cancel-seed"
            >
              {seedJob.cancelled ? "Cancelling…" : "Cancel"}
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            onClick={() => seedSampleHvac.mutate()}
            disabled={seedSampleHvac.isPending}
            data-testid="button-seed-sample-hvac"
            title="Insert ~12 fake HVAC businesses (no API calls) for local demo + testing"
          >
            {seedSampleHvac.isPending ? "Seeding sample…" : "Seed sample HVAC leads"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Seeding runs all 12 verticals × 2 metros (24 Places queries). Use the
          Limit field above to cap businesses per leg.
        </p>

        {seedJob && (
          <div
            className="border rounded-md p-3 space-y-2 bg-muted/30"
            data-testid="seed-progress"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <span className="font-medium" data-testid="text-seed-summary">
                  {seedDone} / {seedJob.legs.length} legs done
                </span>{" "}
                <span className="text-muted-foreground">
                  · {seedJob.total_discovered} businesses so far
                  {seedFailed.length > 0 && (
                    <span className="text-rose-600">
                      {" "}
                      · {seedFailed.length} failed
                    </span>
                  )}
                </span>
              </div>
              <div className="text-xs text-muted-foreground">
                {seedJob.state === "running" ? (
                  seedRunningLeg ? (
                    <span data-testid="text-seed-current">
                      Running: {seedRunningLeg.msa} · {seedRunningLeg.vertical}…
                    </span>
                  ) : (
                    "Starting…"
                  )
                ) : seedJob.state === "cancelled" ? (
                  "Cancelled"
                ) : (
                  "Done"
                )}
              </div>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{
                  width: `${(seedDone / Math.max(seedJob.legs.length, 1)) * 100}%`,
                }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {seedJob.legs.map((leg) => {
                const key = `${leg.msa}-${leg.vertical}`;
                const cls =
                  leg.status === "done"
                    ? "bg-emerald-100 text-emerald-700 border-emerald-300"
                    : leg.status === "running"
                      ? "bg-blue-100 text-blue-700 border-blue-300 animate-pulse"
                      : leg.status === "failed"
                        ? "bg-rose-100 text-rose-700 border-rose-300"
                        : leg.status === "cancelled"
                          ? "bg-muted text-muted-foreground border-muted-foreground/20"
                          : "bg-background text-muted-foreground border-muted-foreground/20";
                return (
                  <div
                    key={key}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] ${cls}`}
                    data-testid={`seed-leg-${key}`}
                    title={leg.error ?? leg.status}
                  >
                    <span>
                      {leg.msa.replace("metro_", "")} · {leg.vertical}
                    </span>
                    {leg.status === "done" && (
                      <span className="font-semibold">
                        {leg.discovered}
                      </span>
                    )}
                    {(leg.status === "failed" ||
                      (leg.status === "done" && seedJob.state !== "running") ||
                      (leg.status === "cancelled" &&
                        seedJob.state !== "running")) && (
                      <button
                        type="button"
                        onClick={() =>
                          retryLeg.mutate({
                            msa: leg.msa,
                            vertical: leg.vertical,
                          })
                        }
                        disabled={retryLeg.isPending}
                        className="underline hover:no-underline disabled:opacity-50"
                        data-testid={`button-retry-${key}`}
                      >
                        retry
                      </button>
                    )}
                    {leg.status === "pending" && seedJob.state === "running" && (
                      <button
                        type="button"
                        onClick={() =>
                          cancelLeg.mutate({
                            msa: leg.msa,
                            vertical: leg.vertical,
                          })
                        }
                        disabled={cancelLeg.isPending}
                        className="underline hover:no-underline disabled:opacity-50"
                        data-testid={`button-cancel-leg-${key}`}
                      >
                        skip
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {seedFailed.length > 0 && (
              <ul
                className="text-xs text-rose-600 space-y-0.5"
                data-testid="seed-failures"
              >
                {seedFailed.map((leg) => (
                  <li key={`fail-${leg.msa}-${leg.vertical}`}>
                    {leg.msa} · {leg.vertical} — {leg.error ?? "unknown error"}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Total</div>
          <div className="text-2xl font-bold">{stats.total}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Scored</div>
          <div className="text-2xl font-bold">{stats.scored}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Hot (≥70)</div>
          <div className="text-2xl font-bold text-emerald-600">{stats.hot}</div>
        </Card>
      </div>

      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Vertical</label>
            <Select value={vertical} onValueChange={setVertical}>
              <SelectTrigger className="w-36" data-testid="select-filter-vertical">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {VERTICALS.map((v) => (
                  <SelectItem key={v} value={v}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">MSA</label>
            <Select value={msa} onValueChange={setMsa}>
              <SelectTrigger className="w-40" data-testid="select-filter-msa">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {MSAS.map((m) => (
                  <SelectItem key={m} value={m}>{MSA_LABELS[m] ?? m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Status</label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-44" data-testid="select-filter-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {PIPELINE_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Min score</label>
            <Input
              type="number"
              min={0}
              max={100}
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value) || 0)}
              className="w-20"
              data-testid="input-min-score"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Min rating</label>
            <Input
              type="number"
              min={0}
              max={5}
              step={0.1}
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value) || 0)}
              className="w-20"
              data-testid="input-min-rating"
            />
          </div>
          <div className="flex gap-2 pb-1">
            <Button
              type="button"
              size="sm"
              variant={trackingMissing ? "default" : "outline"}
              onClick={() => setTrackingMissing((v) => !v)}
              data-testid="chip-tracking-missing"
            >
              Tracking missing
            </Button>
            <Button
              type="button"
              size="sm"
              variant={adsDetected ? "default" : "outline"}
              onClick={() => setAdsDetected((v) => !v)}
              data-testid="chip-ads-detected"
            >
              Ads detected
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted-foreground border-b">
                <th className="py-2 pr-3">Score</th>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Vertical</th>
                <th className="py-2 pr-3">City</th>
                <th className="py-2 pr-3">Rating</th>
                <th className="py-2 pr-3">Sub-scores</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Jobs</th>
              </tr>
            </thead>
            <tbody>
              {query.isLoading && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-muted-foreground">
                    Loading…
                  </td>
                </tr>
              )}
              {!query.isLoading && rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-muted-foreground">
                    No businesses yet — run Discover above.
                  </td>
                </tr>
              )}
              {rows.map((b) => {
                const score = b.latest_audit?.opportunity_score ?? null;
                const sub = (b.latest_audit?.sub_scores ?? {}) as Record<
                  string,
                  number | null
                >;
                return (
                  <tr
                    key={b.id}
                    className="border-b hover:bg-muted/40"
                    data-testid={`row-business-${b.id}`}
                  >
                    <td className="py-2 pr-3">
                      <span
                        className={`inline-flex items-center justify-center w-10 h-7 rounded text-xs font-semibold ${scoreColor(score)}`}
                      >
                        {score ?? "—"}
                      </span>
                    </td>
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-1.5">
                        <Link href={`/business/${b.id}`} className="font-medium hover:underline">
                          {b.name}
                        </Link>
                        {b.is_test && (
                          <Badge
                            variant="outline"
                            className="bg-amber-100 text-amber-800 border-amber-300 text-[10px] px-1.5 py-0"
                            data-testid={`badge-test-${b.id}`}
                          >
                            TEST
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">{b.phone ?? ""}</div>
                    </td>
                    <td className="py-2 pr-3 text-muted-foreground">{b.vertical ?? "—"}</td>
                    <td className="py-2 pr-3 text-muted-foreground">{b.city ?? "—"}</td>
                    <td className="py-2 pr-3 text-xs whitespace-nowrap">
                      {b.rating ? `${Number(b.rating).toFixed(1)}★` : "—"}{" "}
                      <span className="text-muted-foreground">
                        ({b.review_count ?? 0})
                      </span>
                    </td>
                    <td className="py-2 pr-3">
                      <div className="flex gap-1 flex-wrap">
                        {SUB_SCORE_KEYS.map((k) => (
                          <span
                            key={k}
                            title={`${k}: ${sub[k] ?? "—"}`}
                            className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[10px] font-medium ${chipColor(sub[k])}`}
                            data-testid={`chip-${k}-${b.id}`}
                          >
                            {SUB_SCORE_LABEL[k]} {sub[k] ?? "—"}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-2 pr-3">
                      <Badge variant="outline">{b.pipeline_status}</Badge>
                    </td>
                    <td className="py-2 pr-3 text-xs text-muted-foreground">
                      {b.jobs.queued > 0 && <span className="text-amber-600">{b.jobs.queued}q </span>}
                      {b.jobs.running > 0 && <span className="text-blue-600">{b.jobs.running}r </span>}
                      {b.jobs.done > 0 && <span className="text-emerald-600">{b.jobs.done}✓ </span>}
                      {b.jobs.failed > 0 && <span className="text-rose-600">{b.jobs.failed}✗</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
