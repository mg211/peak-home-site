const API_BASE = "/api";

async function request<T>(
  path: string,
  opts: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(opts.headers ?? {}),
    },
    ...opts,
  });
  if (res.status === 401) {
    const returnTo = encodeURIComponent(window.location.pathname);
    window.location.href = `${API_BASE}/login?returnTo=${returnTo}`;
    throw new Error("Unauthenticated");
  }
  if (res.status === 403) {
    throw new Error("Not authorized — admin only");
  }
  if (!res.ok) {
    let detail = "";
    try {
      detail = (await res.json()).error ?? "";
    } catch {}
    throw new Error(detail || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: "POST", body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
};

export type AuthUser = {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
};

export type Business = {
  id: string;
  name: string;
  vertical: string | null;
  city: string | null;
  state: string;
  msa: string | null;
  website_url: string | null;
  phone: string | null;
  gbp_place_id: string;
  rating: string | null;
  review_count: number | null;
  pipeline_status: string;
  notes: string | null;
  is_test: boolean;
  created_at: string;
  updated_at: string;
};

export type Audit = {
  id: string;
  business_id: string;
  opportunity_score: number;
  sub_scores: Record<string, number | null>;
  talking_points: string[];
  incubation_difficulty: "easy" | "medium" | "hard" | null;
  generated_at: string;
};

export type Contact = {
  id: string;
  business_id: string;
  first_name: string | null;
  last_name: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
};

export type OutreachAttempt = {
  id: string;
  business_id: string;
  contact_id: string | null;
  channel: string | null;
  template_key: string | null;
  subject: string | null;
  body: string | null;
  to_email: string | null;
  from_email: string | null;
  provider: string | null;
  provider_message_id: string | null;
  status: string;
  sent_at: string | null;
  opens: number;
  last_opened_at: string | null;
  bounced_at: string | null;
  bounce_reason: string | null;
  reply_text: string | null;
  reply_at: string | null;
  created_at: string;
};

export type EmailConfig = {
  configured: boolean;
  webhook_configured: boolean;
  from_email: string | null;
};

export type AuditJob = {
  id: string;
  business_id: string;
  source: string;
  status: string;
  attempts: number;
  last_error: string | null;
  scheduled_for: string;
  completed_at: string | null;
};

export type BusinessListItem = Business & {
  latest_audit: Audit | null;
  jobs: { queued: number; running: number; done: number; failed: number };
};

export type OutreachSequence = {
  id: string;
  business_id: string;
  contact_id: string | null;
  to_email: string | null;
  template_key: string;
  day_offset: number;
  outreach_step: number;
  status: "active" | "stopped" | "completed";
  stopped_reason: string | null;
  enrolled_at: string;
  next_send_at: string;
  last_sent_at: string | null;
  updated_at: string;
};

export type BusinessDetail = {
  business: Business;
  audit: Audit | null;
  jobs: AuditJob[];
  signals: Record<string, unknown>;
  contacts: Contact[];
  outreach: OutreachAttempt[];
  sequences: OutreachSequence[];
};

export const PIPELINE_STATUSES = [
  "identified",
  "audited",
  "outreach_sent",
  "contacted",
  "replied",
  "discovery_booked",
  "discovery_completed",
  "incubating",
  "handed_off",
  "closed",
  "dropped",
] as const;

export const VERTICALS = [
  "hvac",
  "roofing",
  "electrical",
  "plumbing",
  "pest",
  "landscaping",
  "garage_door",
  "locksmith",
  "painting",
  "flooring",
  "handyman",
  "junk_removal",
] as const;

export const MSAS = ["metro_atlanta", "augusta"] as const;
export const MSA_LABELS: Record<string, string> = {
  metro_atlanta: "Metro Atlanta",
  augusta: "Augusta",
};

export const TEMPLATE_KEYS = ["ads_led", "reviews_led", "tracking_led"] as const;
export const TEMPLATE_LABELS: Record<string, string> = {
  ads_led: "Lead with ads",
  reviews_led: "Lead with reviews",
  tracking_led: "Lead with tracking",
};
