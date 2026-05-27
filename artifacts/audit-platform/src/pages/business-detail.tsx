import { useState } from "react";
import { Link, useRoute } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  api,
  PIPELINE_STATUSES,
  TEMPLATE_KEYS,
  TEMPLATE_LABELS,
  type BusinessDetail,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ScoreRadial } from "@/components/score-radial";

function contactName(c: { first_name: string | null; last_name: string | null }): string {
  return [c.first_name, c.last_name].filter(Boolean).join(" ") || "—";
}

export default function BusinessDetailPage() {
  const [, params] = useRoute("/business/:id");
  const id = params?.id ?? "";
  const qc = useQueryClient();
  const { toast } = useToast();
  const [draftKey, setDraftKey] = useState<string>("ads_led");
  const [draftBody, setDraftBody] = useState<string>("");
  const [draftSubject, setDraftSubject] = useState<string>("");

  const detail = useQuery({
    queryKey: ["business", id],
    queryFn: () => api.get<BusinessDetail>(`/audit/businesses/${id}`),
    enabled: !!id,
  });

  const refresh = useMutation({
    mutationFn: () => api.post(`/audit/businesses/${id}/refresh`, {}),
    onSuccess: () => {
      toast({ title: "Re-audit enqueued" });
      qc.invalidateQueries({ queryKey: ["business", id] });
    },
  });

  const updateStatus = useMutation({
    mutationFn: (status: string) =>
      api.patch(`/audit/businesses/${id}`, { pipeline_status: status }),
    onSuccess: () => {
      toast({ title: "Status updated" });
      qc.invalidateQueries({ queryKey: ["business", id] });
      qc.invalidateQueries({ queryKey: ["businesses"] });
    },
  });

  const draft = useMutation({
    mutationFn: () =>
      api.post<{ subject: string; body: string }>(`/audit/outreach/draft`, {
        business_id: id,
        template_key: draftKey,
      }),
    onSuccess: (r) => {
      setDraftBody(r.body);
      setDraftSubject(r.subject);
    },
    onError: (e: Error) =>
      toast({ title: "Draft failed", description: e.message, variant: "destructive" }),
  });

  const logOutreach = useMutation({
    mutationFn: () =>
      api.post(`/audit/outreach`, {
        business_id: id,
        channel: "email",
        template_key: draftKey,
        body: `Subject: ${draftSubject}\n\n${draftBody}`,
      }),
    onSuccess: () => {
      toast({ title: "Outreach logged" });
      setDraftBody("");
      setDraftSubject("");
      qc.invalidateQueries({ queryKey: ["business", id] });
    },
  });

  const copy = async () => {
    const text = draftSubject
      ? `Subject: ${draftSubject}\n\n${draftBody}`
      : draftBody;
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Copied to clipboard" });
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  if (detail.isLoading) return <div className="p-8 text-muted-foreground">Loading…</div>;
  if (detail.error)
    return <div className="p-8 text-destructive">Error: {(detail.error as Error).message}</div>;
  if (!detail.data) return null;

  const { business: b, audit, jobs, signals, contacts, outreach } = detail.data;
  const sub = audit?.sub_scores ?? {};

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <Link href="/" className="text-sm text-muted-foreground hover:underline">
            ← Back
          </Link>
          <h1 className="text-2xl font-bold mt-1" data-testid="text-business-name">{b.name}</h1>
          <div className="text-sm text-muted-foreground">
            {b.vertical} · {b.city} · {b.phone ?? "—"} · {b.rating ?? "—"}★ ({b.review_count ?? 0})
          </div>
          {b.website_url && (
            <a
              href={b.website_url}
              target="_blank"
              rel="noreferrer"
              className="text-sm text-primary hover:underline"
            >
              {b.website_url}
            </a>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{b.pipeline_status}</Badge>
          <Select onValueChange={(v) => updateStatus.mutate(v)}>
            <SelectTrigger className="w-44" data-testid="select-status">
              <SelectValue placeholder="Set status…" />
            </SelectTrigger>
            <SelectContent>
              {PIPELINE_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            onClick={() => refresh.mutate()}
            disabled={refresh.isPending}
            data-testid="button-refresh"
          >
            {refresh.isPending ? "Queuing…" : "Re-audit"}
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4 flex flex-col items-center justify-center">
          <div className="text-xs text-muted-foreground mb-2">Opportunity Score</div>
          <ScoreRadial label="" value={audit?.opportunity_score ?? null} size={140} />
          {audit?.incubation_difficulty && (
            <Badge className="mt-3" variant="secondary">
              Difficulty: {audit.incubation_difficulty}
            </Badge>
          )}
        </Card>
        <Card className="p-4 col-span-2">
          <div className="text-xs text-muted-foreground mb-3">Sub-scores</div>
          {Object.keys(sub).length === 0 ? (
            <div className="text-sm text-muted-foreground">No audit yet.</div>
          ) : (
            <div className="grid grid-cols-3 md:grid-cols-6 gap-2 justify-items-center">
              {Object.entries(sub).map(([k, v]) => (
                <ScoreRadial key={k} label={k} value={v ?? null} />
              ))}
            </div>
          )}
        </Card>
      </div>

      {audit?.talking_points && audit.talking_points.length > 0 && (
        <Card className="p-4">
          <div className="text-sm font-semibold mb-2">Talking points</div>
          <ul className="list-disc pl-5 space-y-1 text-sm">
            {audit.talking_points.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
        </Card>
      )}

      <Card className="p-4 space-y-3">
        <div className="text-sm font-semibold">Draft outreach</div>
        <div className="flex items-end gap-3">
          <Select value={draftKey} onValueChange={setDraftKey}>
            <SelectTrigger className="w-56" data-testid="select-template">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TEMPLATE_KEYS.map((k) => (
                <SelectItem key={k} value={k}>{TEMPLATE_LABELS[k]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => draft.mutate()} disabled={draft.isPending} data-testid="button-draft">
            {draft.isPending ? "Drafting…" : "Generate draft"}
          </Button>
        </div>
        {(draftSubject || draftBody) && (
          <div className="space-y-2">
            <Input
              value={draftSubject}
              onChange={(e) => setDraftSubject(e.target.value)}
              placeholder="Subject"
              data-testid="input-subject"
            />
            <Textarea
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              rows={12}
              className="font-mono text-xs"
              data-testid="textarea-body"
            />
            <div className="flex gap-2">
              <Button onClick={copy} variant="outline" data-testid="button-copy">
                Copy to clipboard
              </Button>
              <Button
                onClick={() => logOutreach.mutate()}
                disabled={logOutreach.isPending || !draftBody}
                data-testid="button-log-outreach"
              >
                Log as sent
              </Button>
            </div>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-4">
          <div className="text-sm font-semibold mb-2">Contacts ({contacts.length})</div>
          {contacts.length === 0 && <div className="text-sm text-muted-foreground">None</div>}
          <ul className="space-y-1 text-sm">
            {contacts.map((c) => (
              <li key={c.id}>
                <span className="font-medium">{contactName(c)}</span>
                <span className="text-muted-foreground">
                  {" "}· {c.role ?? "—"} · {c.email ?? c.phone ?? "—"}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-4">
          <div className="text-sm font-semibold mb-2">Outreach history ({outreach.length})</div>
          {outreach.length === 0 && <div className="text-sm text-muted-foreground">None</div>}
          <ul className="space-y-2 text-sm">
            {outreach.map((o) => (
              <li key={o.id} className="border-l-2 border-muted pl-2">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{o.channel ?? "—"} · {o.template_key ?? "ad-hoc"}</span>
                  <span>{new Date(o.created_at).toLocaleDateString()}</span>
                </div>
                <div className="text-muted-foreground line-clamp-3 whitespace-pre-wrap">
                  {o.body}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="p-4">
        <div className="text-sm font-semibold mb-2">Audit jobs</div>
        <table className="w-full text-xs">
          <thead className="text-muted-foreground text-left">
            <tr>
              <th className="py-1">Source</th>
              <th>Status</th>
              <th>Attempts</th>
              <th>Scheduled</th>
              <th>Completed</th>
              <th>Error</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={j.id} className="border-t">
                <td className="py-1">{j.source}</td>
                <td><Badge variant="outline">{j.status}</Badge></td>
                <td>{j.attempts}</td>
                <td className="text-muted-foreground">
                  {new Date(j.scheduled_for).toLocaleString()}
                </td>
                <td className="text-muted-foreground">
                  {j.completed_at ? new Date(j.completed_at).toLocaleString() : "—"}
                </td>
                <td className="text-destructive truncate max-w-xs">{j.last_error ?? ""}</td>
              </tr>
            ))}
            {jobs.length === 0 && (
              <tr>
                <td colSpan={6} className="py-4 text-center text-muted-foreground">No jobs</td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      <Card className="p-4">
        <div className="text-sm font-semibold mb-2">Raw signals (latest per source)</div>
        <pre className="text-xs bg-muted p-3 rounded overflow-auto max-h-96">
          {JSON.stringify(signals, null, 2)}
        </pre>
      </Card>
    </div>
  );
}
