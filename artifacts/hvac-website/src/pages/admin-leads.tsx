import { useEffect, useState } from "react";
import { useAuth } from "@workspace/replit-auth-web";
import { usePageMeta } from "@/components/PageMeta";

interface Lead {
  id: number; name: string; phone: string; email: string; service: string; message: string | null;
  utm_source: string | null; utm_medium: string | null; utm_campaign: string | null;
  utm_content: string | null; utm_term: string | null; gclid: string | null; fbclid: string | null;
  landing_page: string | null; referrer: string | null; is_test: boolean; created_at: string;
}

const COLS: (keyof Lead)[] = ["id", "created_at", "name", "phone", "email", "service", "message",
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid",
  "landing_page", "referrer", "is_test"];

type State = { kind: "loading" } | { kind: "denied" } | { kind: "error" } | { kind: "ok"; leads: Lead[] };

function show(lead: Lead, col: keyof Lead): string {
  const v = lead[col];
  if (col === "created_at") return new Date(String(v)).toLocaleString();
  if (v === null || v === undefined || v === "") return "-";
  return String(v);
}

export default function AdminLeads() {
  usePageMeta("Leads | Peak Home Services (Demo)");
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    if (!isAuthenticated) return;
    fetch("/api/admin/leads", { credentials: "include" })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) return setState({ kind: "denied" });
        if (!res.ok) return setState({ kind: "error" });
        const data = await res.json();
        setState({ kind: "ok", leads: data.leads });
      })
      .catch(() => setState({ kind: "error" }));
  }, [isAuthenticated]);

  const login = () => { window.location.href = "/api/login?returnTo=" + encodeURIComponent("/admin/leads"); };

  let body;
  if (isLoading) body = <p>Checking sign-in...</p>;
  else if (!isAuthenticated) body = (<><p>Please log in to see leads.</p><button className="btn" onClick={login}>Log in</button></>);
  else if (state.kind === "loading") body = <p>Loading leads...</p>;
  else if (state.kind === "denied") body = <p>Your account does not have access to this page.</p>;
  else if (state.kind === "error") body = <p className="form-error">Could not load leads. Try refreshing.</p>;
  else if (state.leads.length === 0) body = <p>No leads yet.</p>;
  else body = (
    <div className="table-scroll">
      <table data-testid="table-leads">
        <thead><tr>{COLS.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>
          {state.leads.map((lead) => (
            <tr key={lead.id}>{COLS.map((c) => <td key={c}>{show(lead, c)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <section className="hero">
      <div className="wrap">
        <p className="kicker">Private</p>
        <h1>Leads</h1>
        {isAuthenticated && (
          <p>Signed in{user?.email ? " as " + user.email : ""}. <button className="btn ghost" onClick={logout}>Log out</button>
            {state.kind === "ok" && <> · {state.leads.length} leads, newest first</>}</p>
        )}
        {body}
      </div>
    </section>
  );
}
