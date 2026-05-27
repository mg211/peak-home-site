/**
 * Seed Test Leads
 * ================
 *
 * Posts 5 form-submission and 5 phone-click payloads to the live tracking
 * endpoints so the team can verify the end-to-end pipeline (DB → Notion →
 * admin dashboard) without filling out forms by hand.
 *
 * Each payload is tagged `is_test: true` so Task #56's wipe action can
 * target only seed data.
 *
 * Usage:
 *   pnpm --filter @workspace/api-server tsx src/scripts/seed-test-leads.ts
 *   # optional: SEED_BASE_URL=https://your.repl.app pnpm ...
 *
 * The same payloads power the in-process admin endpoint
 * `POST /api/admin/seed-test-leads` so the dashboard button produces
 * identical rows.
 */

export interface SeedFormPayload {
  event_name: "generate_lead";
  form_data: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    serviceType?: string;
    message?: string;
  };
  attribution: {
    utm_source: string | null;
    utm_medium: string | null;
    utm_campaign: string | null;
    landing_page: string;
  };
  page: string;
  is_test: true;
}

export interface SeedPhonePayload {
  event_name: "phone_click";
  source: string;
  phone_number: string;
  attribution: {
    utm_source: string | null;
    utm_medium: string | null;
    utm_campaign: string | null;
    landing_page: string;
  };
  page: string;
  is_test: true;
}

export const SEED_FORM_PAYLOADS: SeedFormPayload[] = [
  {
    event_name: "generate_lead",
    form_data: {
      firstName: "Test",
      lastName: "Anderson",
      phone: "404-555-0101",
      email: "test.anderson@example.com",
      serviceType: "hvac",
      message: "AC stopped cooling, looking for same-day repair.",
    },
    attribution: {
      utm_source: "google",
      utm_medium: "cpc",
      utm_campaign: "atl_ac_repair",
      landing_page: "/services/ac-repair",
    },
    page: "/contact",
    is_test: true,
  },
  {
    event_name: "generate_lead",
    form_data: {
      firstName: "Test",
      lastName: "Brooks",
      phone: "404-555-0102",
      email: "test.brooks@example.com",
      serviceType: "electrical",
      message: "Need a panel inspection.",
    },
    attribution: {
      utm_source: "facebook",
      utm_medium: "paid_social",
      utm_campaign: "atl_electrical_q2",
      landing_page: "/services/electrical",
    },
    page: "/services/electrical",
    is_test: true,
  },
  {
    event_name: "generate_lead",
    form_data: {
      firstName: "Test",
      lastName: "Carter",
      phone: "404-555-0103",
      serviceType: "heating",
      message: "Furnace blowing cold — quote please.",
    },
    attribution: {
      utm_source: null,
      utm_medium: null,
      utm_campaign: null,
      landing_page: "/services/heating",
    },
    page: "/services/heating",
    is_test: true,
  },
  {
    event_name: "generate_lead",
    form_data: {
      firstName: "Test",
      lastName: "Diaz",
      phone: "404-555-0104",
      email: "test.diaz@example.com",
      serviceType: "hvac",
      message: "Want a maintenance plan quote.",
    },
    attribution: {
      utm_source: "yelp",
      utm_medium: "referral",
      utm_campaign: null,
      landing_page: "/",
    },
    page: "/contact",
    is_test: true,
  },
  {
    event_name: "generate_lead",
    form_data: {
      firstName: "Test",
      lastName: "Evans",
      phone: "404-555-0105",
      serviceType: "emergency",
      message: "Water leaking from HVAC closet, urgent.",
    },
    attribution: {
      utm_source: "google",
      utm_medium: "organic",
      utm_campaign: null,
      landing_page: "/emergency-hvac",
    },
    page: "/emergency-hvac",
    is_test: true,
  },
];

export const SEED_PHONE_PAYLOADS: SeedPhonePayload[] = [
  {
    event_name: "phone_click",
    source: "hero_cta",
    phone_number: "404-555-0201",
    attribution: {
      utm_source: "google",
      utm_medium: "cpc",
      utm_campaign: "atl_ac_repair",
      landing_page: "/",
    },
    page: "/",
    is_test: true,
  },
  {
    event_name: "phone_click",
    source: "header_call",
    phone_number: "404-555-0202",
    attribution: {
      utm_source: "facebook",
      utm_medium: "paid_social",
      utm_campaign: "atl_electrical_q2",
      landing_page: "/services/electrical",
    },
    page: "/services/electrical",
    is_test: true,
  },
  {
    event_name: "phone_click",
    source: "emergency_banner",
    phone_number: "404-555-0203",
    attribution: {
      utm_source: null,
      utm_medium: null,
      utm_campaign: null,
      landing_page: "/emergency-hvac",
    },
    page: "/emergency-hvac",
    is_test: true,
  },
  {
    event_name: "phone_click",
    source: "footer_cta",
    phone_number: "404-555-0204",
    attribution: {
      utm_source: "yelp",
      utm_medium: "referral",
      utm_campaign: null,
      landing_page: "/services/heating",
    },
    page: "/services/heating",
    is_test: true,
  },
  {
    event_name: "phone_click",
    source: "service_card",
    phone_number: "404-555-0205",
    attribution: {
      utm_source: "google",
      utm_medium: "organic",
      utm_campaign: null,
      landing_page: "/services/ac-repair",
    },
    page: "/services/ac-repair",
    is_test: true,
  },
];

export interface SeedResult {
  kind: "form" | "phone";
  index: number;
  ok: boolean;
  status?: number;
  error?: string;
}

async function postJSON(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/**
 * Drive both tracking endpoints over real HTTP. Used by the CLI entry
 * point below. The admin in-process route uses a different code path
 * (direct DB inserts via repo + Notion forwarding).
 */
export async function runSeedOverHttp(baseUrl: string): Promise<SeedResult[]> {
  const results: SeedResult[] = [];
  for (let i = 0; i < SEED_FORM_PAYLOADS.length; i++) {
    try {
      const res = await postJSON(`${baseUrl}/api/track-lead`, SEED_FORM_PAYLOADS[i]);
      results.push({ kind: "form", index: i, ok: res.ok, status: res.status });
    } catch (err) {
      results.push({
        kind: "form",
        index: i,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  for (let i = 0; i < SEED_PHONE_PAYLOADS.length; i++) {
    try {
      const res = await postJSON(`${baseUrl}/api/track-phone`, SEED_PHONE_PAYLOADS[i]);
      results.push({ kind: "phone", index: i, ok: res.ok, status: res.status });
    } catch (err) {
      results.push({
        kind: "phone",
        index: i,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return results;
}

// CLI entry — only runs when invoked directly via tsx / node.
const isDirectInvocation =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  /seed-test-leads(\.[cm]?[tj]s)?$/.test(process.argv[1]);

if (isDirectInvocation) {
  const baseUrl =
    process.env["SEED_BASE_URL"] ?? `http://localhost:${process.env["PORT"] ?? "8080"}`;
  console.log(`[seed-test-leads] POSTing 10 test leads to ${baseUrl} ...`);
  runSeedOverHttp(baseUrl)
    .then((results) => {
      const passed = results.filter((r) => r.ok).length;
      const failed = results.length - passed;
      for (const r of results) {
        const tag = r.ok ? "OK" : "FAIL";
        console.log(`  [${tag}] ${r.kind} #${r.index + 1}  status=${r.status ?? "n/a"} ${r.error ?? ""}`);
      }
      console.log(`[seed-test-leads] done — ${passed} passed, ${failed} failed`);
      process.exit(failed === 0 ? 0 : 1);
    })
    .catch((err) => {
      console.error("[seed-test-leads] fatal", err);
      process.exit(1);
    });
}
