# Tracking & Attribution Spec — Peak Home Services Demo

| | |
|---|---|
| **Status** | Living document — describes the system **as it is today**, including known gaps |
| **Owner** | Maurice Gibson ([@mg211](https://github.com/mg211)) |
| **Last updated** | 2026-12-02 |
| **Spec version** | 0.1 |
| **Code covered** | `artifacts/hvac-website` (frontend), `artifacts/api-server` (Express API), `lib/db` (Drizzle schema) |

> **Reviewers:** every behavior below is traced to a file path. If the code and this spec disagree, the code is the truth and this spec has a bug — please flag it (see [§11](#11-how-to-review-and-give-feedback)).

---

## 1. Purpose and scope

This repo is a working demo of a lead-generation site for a **fictional** home-services company ("Peak Home Services", HVAC and electrical, Metro Atlanta). It exists to show and practice how marketing data moves from an ad click to a recorded lead: capture, identity, attribution, conversion counting, storage, and forwarding to ad platforms.

**In scope**
- Client-side capture of campaign parameters and click IDs
- The GTM `dataLayer` contract (event names and parameters)
- Server-side event endpoints, the database model, and source normalization
- Conversion definitions and counting rules
- Platform forwarding (GA4 Measurement Protocol, Meta CAPI, TikTok, CallRail, ServiceTitan, Notion)
- Synthetic test data and the public demo dashboard

**Out of scope for this version**
- Live ad-platform connections. All traffic is simulated; no ad spend. Forwarders run in demo mode or skip when credentials are absent.
- The GTM container's internal configuration (tags, triggers, variables). It is not stored in this repo yet — see gap **G-11**.
- Site content and design. Business details (reviews, ratings, badges, address, phone `(800) 555-0147`) are placeholders for a fictional company.
- The audit platform (`artifacts/audit-platform`) and the `/api/audit/*` routes.

---

## 2. System overview

```mermaid
flowchart LR
    subgraph Browser
        URL["Landing URL<br/>utm_* · gclid · fbclid"]
        ATTR["attribution.ts<br/>captureAttribution()"]
        STORE[("sessionStorage + localStorage<br/>rrhe_* keys")]
        EVT["events.ts<br/>trackPhoneClick · trackLeadGenerate · …"]
        DL["window.dataLayer"]
    end

    subgraph Google
        GTM["GTM container<br/>GTM-W7FQJSCX"]
        GA4["GA4 property<br/>G-VNRY5YTW3W"]
    end

    subgraph API["Express API (/api)"]
        SESS["POST /tracking/session"]
        LEAD["POST /track-lead"]
        PHONE["POST /track-phone"]
        GEN["POST /track-event"]
        TWI["POST /twilio/status"]
        NORM["normalizeSource()"]
        FWD["forwardLeadEvent()"]
        MEM[("in-memory event log")]
    end

    subgraph Postgres
        TS[("tracking_sessions")]
        LD[("leads")]
    end

    subgraph Destinations
        MP["GA4 Measurement Protocol<br/>(demo mode)"]
        CAPI["Meta CAPI · TikTok · CallRail · ServiceTitan<br/>(skip without credentials)"]
        NOTION["Notion"]
        DASH["/admin · /demo/admin dashboards"]
    end

    URL --> ATTR --> STORE
    ATTR --> SESS --> NORM --> TS
    EVT --> DL --> GTM --> GA4
    EVT --> LEAD --> NORM --> LD
    EVT --> PHONE --> LD
    EVT --> GEN --> MEM
    TWI --> LD
    LD --> FWD --> MP
    FWD --> CAPI
    LEAD --> NOTION
    PHONE --> NOTION
    TS --> DASH
    LD --> DASH
```

Every tracked action takes **two paths**: a `dataLayer` push that GTM turns into GA4 events (client-side), and a `fetch` to the site's own API (server-side, sent with `keepalive: true`). The server path survives ad blockers and keeps a first-party copy of every lead with its attribution.

---

## 3. Identity model

| ID | Created by | Stored in | Lifetime | Purpose |
|---|---|---|---|---|
| `visitor_id` | `getOrCreateVisitorId()` in `attribution.ts` — `crypto.randomUUID()` | `localStorage["rrhe_visitor_id"]` | Until the browser's storage is cleared | Links sessions and leads from the same browser |
| `session_id` | `generateSessionId()` on first capture; may be replaced by the server-confirmed ID in `persistSessionId()` | Inside the attribution blob, plus `localStorage["rrhe_session_id"]` | **Effectively the same as `visitor_id`** — see G-01 | Groups events into one visit |
| GA4 `client_id` | gtag.js (`_ga` cookie) | Cookie | 2 years by default | GA4's own user identity |
| Server MP `client_id` | `buildClientId()` → `server-side.<session_id>` | Not stored | Per call | Identity used for Measurement Protocol events |
| Twilio caller | `From` number on the status callback | `leads.phone` | — | Calls are **not** linked to `visitor_id` or `session_id` |

**Fallbacks.** If `crypto.randomUUID` is unavailable, IDs are `<timestamp>-<random>` strings. The server turns non-UUID values into a deterministic UUID v5 (`toUUID()` in `routes/tracking.ts`), so the `uuid` columns never reject them.

**Known mismatch.** The site's `visitor_id`, GA4's `client_id`, and the Measurement Protocol `client_id` are three different identities. Nothing joins them. See G-07.

---

## 4. Attribution capture

**File:** `artifacts/hvac-website/src/tracking/attribution.ts`
**Runs:** on mount of `TrackingInit` in `App.tsx`, and again inside every server-side tracking call.

### 4.1 Parameters captured

| Field | Source |
|---|---|
| `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` | URL query string |
| `gclid` | URL query string (Google Ads auto-tagging) |
| `fbclid` | URL query string (Meta) |
| `landing_page` | `location.pathname + location.search` at first capture |
| `referrer` | `document.referrer` |
| `timestamp` | ISO time of first capture |
| `device_type` | User-agent regex (`mobile` / `tablet` / `desktop`) |
| `session_id`, `visitor_id` | See §3 |

Not captured: `ttclid` (TikTok), `epik` (Pinterest), `msclkid` (Microsoft Ads), `gbraid` / `wbraid` (Google Ads on iOS). The `leads` table has `ttclid` and `epik` columns, but nothing writes to them (G-09).

### 4.2 Storage keys

| Key | Storage | Contents |
|---|---|---|
| `rrhe_attribution` | sessionStorage | Attribution blob for this tab |
| `rrhe_attribution_persist` | localStorage | Copy of the same blob that persists across tabs and visits |
| `rrhe_visitor_id` | localStorage | `visitor_id` |
| `rrhe_session_id` | localStorage | Last server-confirmed `session_id` |
| `rrhe_session_tracked` | sessionStorage | Flag that stops repeat `POST /tracking/session` calls in a tab |

### 4.3 Resolution order (`captureAttribution()`)

1. If sessionStorage has a blob → return it. Backfill `visitor_id` / `device_type` if missing.
2. Else, if localStorage has a blob → copy it into sessionStorage and return it.
3. Else → read the URL, build a new blob, and write it to both stores.

**Effective attribution rule: first touch, permanently.** Step 2 means a returning visitor always gets their *first-ever* blob back, including the original `session_id`, `gclid` and `timestamp`. URL parameters on later visits are never read. This is G-01, the most important gap in this spec.

### 4.4 Where attribution travels

- **Hidden form inputs.** `getAttributionForForm()` renders the non-null fields as `<input type="hidden">`, so GTM's Form Field variables can read them.
- **Server payloads.** `forwardToServer()` in `events.ts` attaches `captureAttribution()` as `attribution`, and copies `visitor_id` and `session_id` to the top level as well.
- **Session row.** `useSessionTracking()` posts a subset of the blob once per `session_id` (`utm_content` and `utm_term` are not sent).

---

## 5. Event dictionary

All `dataLayer` pushes go through `pushToDataLayer()` in `tracking/gtm.ts`. "Server" is the API endpoint the same call hits.

| Event | Fired by | When | `dataLayer` parameters | Server endpoint → storage | Conversion? |
|---|---|---|---|---|---|
| `page_view` | `trackPageView()` via `TrackingInit` | Every SPA route change | `page_path`, `page_title` | — | No |
| *(session start)* | `useSessionTracking()` | Once per `session_id` per tab | — | `POST /api/tracking/session` → `tracking_sessions` (upsert, no-op on conflict) | No |
| `phone_click` | `trackPhoneClick(source)` | Click on a `tel:` CTA | `event_category: "contact"`, `event_label: source`, `phone_number` | `POST /api/track-phone` → `leads` row, `lead_type = "phone_click"` (or `"emergency_click"` if `source` contains "emergency") → forwarders + Notion | Treated as a lead today (G-06) |
| `emergency_click` | `trackEmergencyClick(source)` | Click on the emergency banner or emergency CTAs | `event_category: "emergency"`, `event_label: source` | `POST /api/track-event` → **in-memory log only** (G-15) | No |
| `financing_click` | `trackFinancingClick(source)` | Click on financing CTAs | `event_category: "financing"`, `event_label: source` | `POST /api/track-event` → in-memory only | No |
| `form_submit` | `trackFormSubmit(formName)` | Form submit handler, before the server responds (after client-side validation on the contact form; none on the quick form) | `event_category: "form"`, `event_label`, `form_name` | `POST /api/track-event` → in-memory only | No (funnel step) |
| `generate_lead` — main form | `ThankYou` component on mount (`thank-you.tsx`) | **Every** load of `/thank-you` (G-02) | `event_category: "lead"`, `value: 150`, `currency: "USD"`, `utm_source`, `utm_medium`, `utm_campaign`, `gclid` | The lead was already sent by `postLeadToServer()` on the contact page, without waiting for a response (G-03) | **Yes — primary** |
| `generate_lead` — quick forms | `trackLeadGenerate(data)` | Quick-form submit on `/hvac` (`form_location: "hvac_quick"`); `events.ts` also mentions `electrical_quick` (verify) | `event_category: "lead"`, `value: 150`, `currency: "USD"`, `service_type`, `form_location` | `POST /api/track-lead` → `leads`, `lead_type = "form_submit"` → forwarders + Notion | **Yes — primary** |
| `phone_call` *(server only)* | Twilio `POST /api/twilio/status` | A completed **inbound** call | — | `leads`, `lead_type = "phone_call"`; UTMs from the webhook URL's query string → forwarders (no Notion) | Should be the call conversion (G-06) |

### 5.1 `phone_click` source labels in use

`hero_cta`, `service_area`, `final_cta`, `header_button`, `footer`, `mobile_sticky`, `contact_info`, `contact_emergency`, `thank_you_page`, `thank_you_emergency`.
The emergency-banner link (`#emergency-banner-call`) calls no `trackPhoneClick` (G-12).

### 5.2 DOM hooks for GTM

Every phone CTA has `class="phone-cta"`, `data-event="phone_click"` and a unique `id` (for example `hero-call-btn`, `header-call-btn`, `mobile-sticky-btn`). Lead forms use `id="lead-form"` or `id="hvac-quick-form"`, plus `class="service-request-form"`. These hooks let GTM use click or form triggers instead of the custom events. **Use one or the other, not both** — see G-11.

---

## 6. Conversion definitions and counting rules

| Conversion | Definition today | Counted where | Intended rule |
|---|---|---|---|
| Form lead (main) | `/thank-you` loads | GA4 via `generate_lead` custom event; DB row created on submit | One per confirmed server save |
| Form lead (quick) | Quick form submitted | GA4 via `generate_lead`; DB row | One per confirmed server save, after validation |
| Phone click | Any `tel:` click | DB row (`leads`), dashboard lead totals | **Micro-conversion** — intent signal, not a lead |
| Phone call | Twilio call `completed`, inbound | DB row (`leads`) | Primary call conversion; add a duration threshold (for example ≥ 60 s) for "qualified call" |

**Lead value.** A flat `150` USD, hardcoded in three places: `events.ts` (`ESTIMATED_LEAD_VALUE`), `thank-you.tsx`, and `event-forwarder.ts`. See G-10.

**Attribution on a lead row.** Each `leads` row stores the attribution of the blob sent with it, which (because of G-01) is the visitor's first touch. `normalized_source` is computed from that blob at insert time.

---

## 7. Server endpoints and data model

### 7.1 Tracking endpoints (`artifacts/api-server/src/routes/tracking.ts`)

| Method and path | Auth | Writes | Notes |
|---|---|---|---|
| `POST /api/tracking/session` | Public | `tracking_sessions` | Canonical session endpoint. Generates IDs if missing; stores the IP from `x-forwarded-for`. Idempotent on `session_id`. |
| `POST /api/track-session` | Public | `tracking_sessions` | Legacy endpoint; coerces legacy IDs to UUID v5. |
| `POST /api/track-lead` | Public | `leads` + in-memory log | Validates with `insertLeadSchema`; 400 on failure, 500 on DB error. Calls `forwardLeadEvent()` and `sendLeadToNotion()` without awaiting them. Merges `firstName` + `lastName` into `name`. |
| `POST /api/track-phone` | Public | `leads` + in-memory log | Always returns 200, even when the DB insert fails. |
| `POST /api/track-event` | Public | In-memory log only | Lost on restart. |
| `GET /api/attribution-data` | `requireAdmin` | — | Debug view of the in-memory log; `?type=`, `?summary=true`. |
| `POST /api/twilio/voice` | Twilio signature | — | Returns TwiML that dials `TWILIO_FORWARD_TO`. |
| `POST /api/twilio/status` | Twilio signature | `leads` | Records completed inbound calls; UTMs come from the webhook URL's query string; `utm_medium` defaults to `"phone"`. |

### 7.2 Dashboard endpoints

| Path | Auth | Notes |
|---|---|---|
| `GET /api/admin/{overview,feed,campaigns,landing-pages,sessions,sources}`, `GET /api/admin/leads` | Replit Auth (`/admin`) | Real data |
| `GET /api/demo/admin/*` | None | Hard-filtered to `is_test = true`; rate-limited to 120 requests/min per IP; sends `X-Robots-Tag: noindex, nofollow` |
| `POST /api/admin/seed-test-leads` | Admin | Inserts 10 test leads |

### 7.3 Tables (`lib/db/src/schema`)

**`tracking_sessions`** — `id` (uuid PK), `session_id` (uuid, unique), `visitor_id`, `landing_page`, `referrer`, `utm_source`, `utm_medium`, `utm_campaign`, `gclid`, `fbclid`, `normalized_source`, `user_agent`, `device_type`, `browser`, `ip_address`, `created_at`. Indexes on `session_id`, `visitor_id`, `utm_source` and `created_at`.

**`leads`** — `id` (serial PK), `name`, `phone` (E.164 where possible), `email`, `service`, `message`, `page_url`, `utm_source`, `utm_medium`, `utm_campaign`, `gclid`, `fbclid`, `ttclid`\*, `epik`\*, `channel`\*, `event_id`\*, `lead_type` (`form_submit` · `phone_click` · `emergency_click` · `phone_call`), `landing_page`, `device_type`, `normalized_source`, `raw_payload` (jsonb), `visitor_id`, `session_id`, `is_test`, `created_at`.
\* Columns exist but no code path writes them (G-09).

### 7.4 Source normalization (`artifacts/api-server/src/lib/normalize-source.ts`)

The function checks these rules in order and returns the first match:

| # | Condition | Bucket |
|---|---|---|
| 1 | `gclid` present, or source contains "google" and medium = `cpc` | `google_cpc` |
| 2 | `fbclid` present, or source starts with "facebook" / is "fb" / "meta", and medium is `cpc` or `paid` | `facebook_paid` |
| 3 | Source starts with "tiktok" and medium is `cpc` or `paid` | `tiktok_paid` |
| 4 | medium = `organic` | `organic` |
| 5 | medium = `email` | `email` |
| 6 | medium = `referral` | `referral` |
| 7 | Source empty, `direct` or `(direct)` | `direct` |
| 8 | Anything else | `other` |

The rules ignore `referrer`, and they don't recognize the medium `paid_social` (G-05).

### 7.5 Platform forwarding (`artifacts/api-server/src/services/event-forwarder.ts`)

`forwardLeadEvent(lead, eventType)` runs every forwarder with `Promise.allSettled`, so one platform failing never blocks the others.

| Platform | Activates when | Sends |
|---|---|---|
| GA4 Measurement Protocol | `GA4_MEASUREMENT_ID` (and `GA4_API_SECRET`) set; otherwise logs a "DEMO MODE" message | `generate_lead` (value 150) or `phone_call` |
| Meta Conversions API | `META_CAPI_TOKEN` + `META_PIXEL_ID` | `Lead` with SHA-256 `em` / `ph`, `event_id = lead_<id>` |
| TikTok Events API | `TIKTOK_ACCESS_TOKEN` + `TIKTOK_PIXEL_ID` | `SubmitForm` or `Contact` |
| CallRail | `CALLRAIL_ACCOUNT_ID` + `CALLRAIL_API_KEY` | Creates a contact for phone events only |
| ServiceTitan | `SERVICETITAN_CLIENT_ID` + `_CLIENT_SECRET` + `_TENANT_ID` | Creates a CRM lead with `leadSource = normalized_source` |
| Team notification | `notifications.ts` | — |
| Notion | `sendLeadToNotion()`; called from `/track-lead` and `/track-phone` only | Lead page |

---

## 8. Test data and simulation

| Mechanism | What it creates | How to run |
|---|---|---|
| `seedDemoTrail()` (`scripts/seed-demo-trail.ts`) | One synthetic visitor (Sarah Mitchell, `visitor_id d3a51bea-1111-4ddd-9999-7770ab0c0001`) with 4 sessions: Google CPC → Facebook → email → direct, plus a phone click and a form lead. All rows `is_test = true`. | Runs automatically when the API boots; idempotent, guarded by a Postgres advisory lock |
| Demo trail link | Pins the dashboard to that visitor | `/demo/admin?trail=demo-abc123` |
| `seed-test-leads.ts` | 5 form leads + 5 phone clicks over HTTP against the live endpoints, all `is_test: true` | `SEED_BASE_URL=… pnpm --filter @workspace/api-server tsx src/scripts/seed-test-leads.ts`, or the dashboard's seed button |
| `seed:traffic` | Described in `replit.md` (24 sessions, 10 leads, post-seed checks) | Script not found in `src/scripts/` — verify (G-13) |

**Caveat for reviewers:** the demo trail writes `normalized_source` values directly instead of calling `normalizeSource()`. It also models four separate sessions per visitor, which the live capture logic cannot produce today (G-01). The demo dashboard therefore shows the **target** behavior, not the current one.

---

## 9. Known gaps

**Severity scale:** **High** = conversion counts or attribution are wrong. **Medium** = data gets lost or will break when a platform goes live. **Low** = cleanup and documentation drift.

| ID | Severity | Area | Current behavior | Impact | Proposed fix |
|---|---|---|---|---|---|
| G-01 | High | Attribution | `captureAttribution()` returns the first-ever localStorage blob forever, including its `session_id`. Later UTMs and click IDs are ignored. | Every later visit and lead credits the first touch; `tracking_sessions` holds roughly one row per browser; multi-touch journeys can't be built from live data. | Define a session (for example 30 min of inactivity, or new campaign parameters in the URL). Store `first_touch` and `last_touch` separately. Mint a new `session_id` for each session. |
| G-02 | High | Conversions | `/thank-you` pushes `generate_lead` on every mount. | Refresh, back button or a direct visit each add a conversion. | On a confirmed submit, set a one-time token in sessionStorage. `/thank-you` fires only if the token exists, then deletes it. |
| G-03 | High | Conversions | The contact form calls `postLeadToServer()` without awaiting it, then navigates to `/thank-you`. | A failed save still counts as a conversion, and the lead is lost. | Await the response; navigate only on 2xx; on failure show an error with the phone number. |
| G-04 | Medium | Forms | The `/hvac` quick form has no validation or confirmation message, and fires `generate_lead` before the server responds. | Empty submissions count as leads, and the user gets no feedback. | Validate with the same Zod schema as the contact form; fire `generate_lead` after a 2xx; show a success state. |
| G-05 | High | Normalization | Medium `paid_social` (used in `channels.ts` and the seed data) → `other`. `bing/cpc` → `other`. `referrer` is ignored, so organic search without UTMs → `direct`. The `@test` cases sit in a comment and never run. | Channel reports misattribute paid social, Microsoft Ads and organic search. | Add medium aliases (`paid_social`, `paidsocial`, `ppc`); add `bing_cpc`; fall back to the referrer domain; move the cases into a real test file. |
| G-06 | Medium | Conversions | Phone clicks are inserted as `leads` rows and counted in dashboard lead totals. | Lead counts are inflated with clicks that may never become calls (for example on desktop). | Split intent events (`phone_click`) from contacts (`form_submit`, `phone_call`). Report calls from Twilio, with a duration threshold. |
| G-07 | Medium | GA4 MP | `client_id = server-side.<session_id>` doesn't match the `_ga` cookie; no `event_id` shared with the browser event. | Once enabled, server events create phantom users and double-count `generate_lead`. | Send the `_ga` client ID with the lead payload; use one `event_id` for both the browser and server copies; choose a single source for each conversion. |
| G-08 | Medium | Meta CAPI | `event_id = lead_<id>` is never shared with a browser Pixel (the Pixel is commented out). `user_data` has no `fbc` / `fbp`, client IP, user agent or `event_source_url`. Phone clicks are sent as `Lead`. | Poor match quality; duplicates once the Pixel is on; a "Lead" event that means two different things. | Generate `event_id` in the browser and send it to both; capture `_fbc` / `_fbp`; add the missing fields; map phone clicks to `Contact`. |
| G-09 | Low | Schema | `ttclid`, `epik`, `channel` and `event_id` are never written. `utm_content` and `utm_term` aren't stored server-side. `channels.ts` describes `/lp/:channel` routes that aren't registered. | Dead columns; lost creative and keyword detail. | Capture the extra click IDs in `attribution.ts`; add `utm_content` / `utm_term` columns; build or delete the `/lp` routes. |
| G-10 | Low | Value | Lead value hardcoded as `150` in three files. | Value-based bidding can't separate an AC replacement from an outlet repair. | One config map from service type to value, shared by client and server. |
| G-11 | Medium | GTM | The GTM container isn't version-controlled. Code comments describe two alternative `generate_lead` triggers (Page View on `/thank-you`, and the custom event). | Reviewers can't check the tag setup; enabling both triggers double-counts. | Export the container JSON to `docs/gtm/`; document the one chosen trigger per conversion. |
| G-12 | Low | Events | The emergency-banner phone link fires `emergency_click` but not `phone_click`. | Undercounts phone intent from the highest-visibility CTA. | Add `trackPhoneClick("emergency_banner")`. |
| G-13 | Low | Docs | `gtm.ts` says the container ID is a placeholder (it's `GTM-W7FQJSCX`). `replit.md` describes a `seed:traffic` script that isn't in `src/scripts/`. Seed landing pages (`/services/ac-repair`) don't match site routes (`/hvac`). | Misleads readers and skews landing-page reports. | Update the comments; align seed paths with real routes. |
| G-14 | Low | Calls | Twilio calls are attributed only through UTMs on the per-number webhook URL; no link to a visitor or session. | Calls can be credited to a campaign, not to a person's journey. | Dynamic number insertion (a number pool keyed by session) if call-level journeys become a goal. |
| G-15 | Medium | Storage | `/api/track-event` keeps `emergency_click`, `financing_click` and `form_submit` in memory only. | Funnel events vanish on restart; form drop-off can't be measured. | Add an `events` table (`event_name`, `session_id`, `visitor_id`, `source`, `page`, `payload`, `created_at`). |

---

## 10. Change log

| Date | Version | Change |
|---|---|---|
| 2026-12-02 | 0.1 | First version. Documents the current system from the code and lists gaps G-01 to G-15. No code changes. |

*Each fix adds a row here — date, gap ID, what changed — and updates the matching sections above.*

---

## 11. How to review and give feedback

- **Spotted an error or a better approach?** Open a GitHub issue titled `[spec] <section or gap ID>: <summary>`, or comment on the line in a pull request.
- **Most useful feedback:** (1) places where this spec disagrees with the code; (2) gaps that are missing or rated wrong; (3) better fixes, especially for G-01, G-07 and G-08.
- **Want to run it?** Open `/demo/admin?trail=demo-abc123` on a running copy, or run the seed scripts in §8 against a local API. Test data is always `is_test = true`.
