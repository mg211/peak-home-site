import { useEffect, useState } from "react";
import { Link, useRoute } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  api,
  PIPELINE_STATUSES,
  TEMPLATE_KEYS,
  TEMPLATE_LABELS,
  type BusinessDetail,
  type EmailConfig,
  type OutreachAttempt,
  type OutreachSequence,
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

function statusVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "bounced" || status === "failed") return "destructive";
  if (status === "replied") return "default";
  if (status === "opened" || status === "delivered" || status === "sent")
    return "secondary";
  return "outline";
}

export default function BusinessDetailPage() {
  const [, params] = useRoute("/business/:id");
  const id = params?.id ?? "";
  const qc = useQueryClient();
  const { toast } = useToast();
  const [draftKey, setDraftKey] = useState<string>("ads_led");
  const [draftBody, setDraftBody] = useState<string>("");
  const [draftSubject, setDraftSubject] = useState<string>("");
  const [toEmail, setToEmail] = useState<string>("");
  const [contactId, setContactId] = useState<string | null>(null);
  const [prefilled, setPrefilled] = useState(false);

  const detail = useQuery({
    queryKey: ["business", id],
    queryFn: () => api.get<BusinessDetail>(`/audit/businesses/${id}`),
    enabled: !!id,
  });

  const emailCfg = useQuery({
    queryKey: ["email-config"],
    queryFn: () => api.get<EmailConfig>(`/audit/email-config`),
  });

  // Pre-fill to_email + contact_id once when contacts first load.
  // Gated so admins can clear/edit the field without it auto-refilling.
  useEffect(() => {
    if (prefilled || !detail.data) return;
    const validContact = detail.data.contacts.find(
      (c) => c.email && /.+@.+\..+/.test(c.email),
    );
    if (validContact) {
      setToEmail(validContact.email!);
      setContactId(validContact.id);
    }
    setPrefilled(true);
  }, [detail.data, prefilled]);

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

  // Send via SendGrid
  const sendEmail = useMutation({
    mutationFn: () =>
      api.post<{ sent: true; attempt_id: string }>(`/audit/outreach`, {
        business_id: id,
        channel: "email",
        template_key: draftKey,
        subject: draftSubject,
        body: draftBody,
        to_email: toEmail,
        contact_id: contactId,
        send: true,
      }),
    onSuccess: () => {
      toast({ title: "Email sent" });
      setDraftBody("");
      setDraftSubject("");
      qc.invalidateQueries({ queryKey: ["business", id] });
    },
    onError: (e: Error) =>
      toast({ title: "Send failed", description: e.message, variant: "destructive" }),
  });

  const enrollSequence = useMutation({
    mutationFn: () =>
      api.post<{ sequence: OutreachSequence }>(`/audit/outreach/sequence`, {
        business_id: id,
        to_email: toEmail || null,
        contact_id: contactId,
      }),
    onSuccess: () => {
      toast({
        title: "Sequence started",
        description: "First touch is sending now; follow-ups are scheduled.",
      });
      qc.invalidateQueries({ queryKey: ["business", id] });
    },
    onError: (e: Error) =>
      toast({ title: "Enroll failed", description: e.message, variant: "destructive" }),
  });

  const stopSequence = useMutation({
    mutationFn: (sequenceId: string) =>
      api.post(`/audit/outreach/sequence/${sequenceId}/stop`, {
        reason: "manual_stop",
      }),
    onSuccess: () => {
      toast({ title: "Sequence stopped" });
      qc.invalidateQueries({ queryKey: ["business", id] });
    },
    onError: (e: Error) =>
      toast({ title: "Stop failed", description: e.message, variant: "destructive" }),
  });

  // Log as already-sent (manual workflow)
  const logOutreach = useMutation({
    mutationFn: () =>
      api.post(`/audit/outreach`, {
        business_id: id,
        channel: "email",
        template_key: draftKey,
        subject: draftSubject,
        body: draftBody,
        to_email: toEmail || null,
        contact_id: contactId,
      }),
    onSuccess: () => {
      toast({ title: "Outreach logged" });
      setDraftBody("");
      setDraftSubject("");
      qc.invalidateQueries({ queryKey: ["business", id] });
    },
    onError: (e: Error) =>
      toast({ title: "Log failed", description: e.message, variant: "destructive" }),
  });

  const markReplied = useMutation({
    mutationFn: (outreachId: string) =>
      api.post(`/audit/outreach/${outreachId}/replied`, {}),
    onSuccess: () => {
      toast({ title: "Marked as replied" });
      qc.invalidateQueries({ queryKey: ["business", id] });
      qc.invalidateQueries({ queryKey: ["businesses"] });
    },
    onError: (e: Error) =>
      toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const markBounced = useMutation({
    mutationFn: (outreachId: string) =>
      api.post(`/audit/outreach/${outreachId}/bounced`, {
        reason: "manual_mark",
      }),
    onSuccess: () => {
      toast({ title: "Marked as bounced" });
      qc.invalidateQueries({ queryKey: ["business", id] });
    },
    onError: (e: Error) =>
      toast({ title: "Failed", description: e.message, variant: "destructive" }),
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

  const { business: b, audit, jobs, signals, contacts, outreach, sequences } = detail.data;
  const sub = audit?.sub_scores ?? {};
  const canSend =
    !!emailCfg.data?.configured && /.+@.+\..+/.test(toEmail) && draftSubject && draftBody;
  const activeSequence = sequences.find((s) => s.status === "active") ?? null;
  const canEnroll =
    !!emailCfg.data?.configured &&
    !activeSequence &&
    /.+@.+\..+/.test(toEmail) &&
    b.pipeline_status !== "closed" &&
    b.pipeline_status !== "dropped";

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
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold">Draft outreach</div>
          {emailCfg.data && !emailCfg.data.configured && (
            <Badge variant="outline" className="text-xs">
              Email sending not configured — log-only mode
            </Badge>
          )}
          {emailCfg.data?.configured && (
            <Badge variant="secondary" className="text-xs">
              Sending from {emailCfg.data.from_email}
            </Badge>
          )}
        </div>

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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <Input
                value={toEmail}
                onChange={(e) => {
                  setToEmail(e.target.value);
                  setContactId(null);
                }}
                placeholder="To: recipient@example.com"
                data-testid="input-to-email"
              />
              <Input
                value={draftSubject}
                onChange={(e) => setDraftSubject(e.target.value)}
                placeholder="Subject"
                data-testid="input-subject"
              />
            </div>
            <Textarea
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              rows={12}
              className="font-mono text-xs"
              data-testid="textarea-body"
            />
            <div className="flex gap-2 flex-wrap">
              <Button
                onClick={() => sendEmail.mutate()}
                disabled={sendEmail.isPending || !canSend}
                data-testid="button-send-email"
                title={
                  !emailCfg.data?.configured
                    ? "SENDGRID_API_KEY + OUTREACH_FROM_EMAIL required"
                    : !/.+@.+\..+/.test(toEmail)
                      ? "Enter a recipient email"
                      : ""
                }
              >
                {sendEmail.isPending ? "Sending…" : "Send email"}
              </Button>
              <Button
                onClick={() => enrollSequence.mutate()}
                disabled={enrollSequence.isPending || !canEnroll}
                variant="secondary"
                data-testid="button-send-sequence"
                title={
                  !emailCfg.data?.configured
                    ? "SENDGRID_API_KEY + OUTREACH_FROM_EMAIL required"
                    : activeSequence
                      ? "Sequence already active"
                      : !/.+@.+\..+/.test(toEmail)
                        ? "Enter a recipient email"
                        : "Enroll in a 3-touch follow-up sequence"
                }
              >
                {enrollSequence.isPending ? "Enrolling…" : "Send sequence"}
              </Button>
              <Button onClick={copy} variant="outline" data-testid="button-copy">
                Copy to clipboard
              </Button>
              <Button
                onClick={() => logOutreach.mutate()}
                disabled={logOutreach.isPending || !draftBody}
                variant="outline"
                data-testid="button-log-outreach"
              >
                Log as sent (manual)
              </Button>
            </div>
          </div>
        )}
      </Card>

      {sequences.length > 0 && (
        <Card className="p-4">
          <div className="text-sm font-semibold mb-2">
            Drip sequences ({sequences.length})
          </div>
          <ul className="space-y-2 text-sm">
            {sequences.map((s) => (
              <li
                key={s.id}
                className="border-l-2 border-muted pl-3"
                data-testid={`sequence-${s.id}`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="flex items-center gap-2 flex-wrap">
                    <Badge
                      variant={
                        s.status === "active"
                          ? "default"
                          : s.status === "completed"
                            ? "secondary"
                            : "outline"
                      }
                    >
                      {s.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      step {s.outreach_step}/3 ·{" "}
                      {s.status === "active"
                        ? `next ${TEMPLATE_LABELS[s.template_key] ?? s.template_key} on ${new Date(s.next_send_at).toLocaleDateString()}`
                        : s.stopped_reason
                          ? `stopped: ${s.stopped_reason}`
                          : `last sent ${s.last_sent_at ? new Date(s.last_sent_at).toLocaleDateString() : "—"}`}
                    </span>
                    {s.to_email && (
                      <span className="text-xs text-muted-foreground">
                        → {s.to_email}
                      </span>
                    )}
                  </span>
                  {s.status === "active" && (
                    <button
                      type="button"
                      className="text-xs text-destructive hover:underline"
                      onClick={() => stopSequence.mutate(s.id)}
                      disabled={stopSequence.isPending}
                      data-testid={`button-stop-sequence-${s.id}`}
                    >
                      Stop
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-4">
          <div className="text-sm font-semibold mb-2">Contacts ({contacts.length})</div>
          {contacts.length === 0 && <div className="text-sm text-muted-foreground">None</div>}
          <ul className="space-y-1 text-sm">
            {contacts.map((c) => (
              <li key={c.id} className="flex items-center justify-between">
                <div>
                  <span className="font-medium">{contactName(c)}</span>
                  <span className="text-muted-foreground">
                    {" "}· {c.role ?? "—"} · {c.email ?? c.phone ?? "—"}
                  </span>
                </div>
                {c.email && (
                  <button
                    type="button"
                    className="text-xs text-primary hover:underline ml-2"
                    onClick={() => {
                      setToEmail(c.email!);
                      setContactId(c.id);
                      toast({ title: `To: ${c.email}` });
                    }}
                  >
                    Use
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-4">
          <div className="text-sm font-semibold mb-2">Outreach history ({outreach.length})</div>
          {outreach.length === 0 && <div className="text-sm text-muted-foreground">None</div>}
          <ul className="space-y-3 text-sm">
            {outreach.map((o: OutreachAttempt) => (
              <li key={o.id} className="border-l-2 border-muted pl-3">
                <div className="flex justify-between items-start gap-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-2 flex-wrap">
                    <Badge variant={statusVariant(o.status)}>{o.status}</Badge>
                    {o.opens > 0 && (
                      <span className="text-primary">
                        👁 {o.opens} open{o.opens === 1 ? "" : "s"}
                      </span>
                    )}
                    {o.bounce_reason && (
                      <span className="text-destructive">
                        bounce: {o.bounce_reason}
                      </span>
                    )}
                  </span>
                  <span>
                    {o.sent_at
                      ? new Date(o.sent_at).toLocaleDateString()
                      : new Date(o.created_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {o.channel ?? "—"} · {o.template_key ?? "ad-hoc"}
                  {o.to_email && ` · → ${o.to_email}`}
                  {o.provider && ` · ${o.provider}`}
                </div>
                {o.subject && (
                  <div className="font-medium text-xs mt-1">{o.subject}</div>
                )}
                <div className="text-muted-foreground line-clamp-3 whitespace-pre-wrap mt-1">
                  {o.body}
                </div>
                {o.reply_text && (
                  <div className="mt-1 p-2 bg-muted rounded text-xs">
                    <span className="font-semibold">Reply:</span> {o.reply_text}
                  </div>
                )}
                {o.status !== "replied" && o.status !== "bounced" && (
                  <div className="flex gap-2 mt-2">
                    <button
                      type="button"
                      className="text-xs text-primary hover:underline"
                      onClick={() => markReplied.mutate(o.id)}
                      disabled={markReplied.isPending}
                      data-testid={`button-mark-replied-${o.id}`}
                    >
                      Mark replied
                    </button>
                    {o.provider && (
                      <button
                        type="button"
                        className="text-xs text-destructive hover:underline"
                        onClick={() => markBounced.mutate(o.id)}
                        disabled={markBounced.isPending}
                      >
                        Mark bounced
                      </button>
                    )}
                  </div>
                )}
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
