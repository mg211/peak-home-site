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

