# Tracking & Attribution Spec — Peak Home Services Demo

| | |
|---|---|
| **Status** | Living document: describes the system as it is today |
| **Owner** | Maurice Gibson ([@mg211](https://github.com/mg211)) |
| **Last updated** | 2026-12-02 |
| **Spec version** | 1.3 |
| **Code covered** | `artifacts/hvac-website` (site), `artifacts/api-server` (API), `lib/db` (database schema) |

> **Reviewers:** if the code and this spec disagree, the code is the truth and the spec has a bug. Please flag it (see §8).

---

## 1. Purpose and scope

A deliberately small demo site for a **fictional** HVAC and electrical company. It is a practice environment for learning marketing data tracking step by step: events, attribution, server-side tagging, ad-platform conversions, consent, offline conversions and reporting. All traffic is simulated. Every page shows a demo banner and is marked `noindex`.

**Out of scope for v1.0:** server-side tagging, ad-platform connections, call tracking and consent mode. These are added module by module (§7).

---

## 2. System overview

```mermaid
flowchart LR
    V["Visitor"] --> SITE["Site pages<br/>/ · /services · /contact · /thank-you"]
    SITE -->|"dataLayer events"| GTM["GTM web container<br/>GTM-W7FQJSCX"]
    GTM --> GA4["GA4 (configured in GTM)"]
    SITE -->|"POST /api/leads"| API["Express API"]
    API --> DB[("leads table")]
    DB --> ADMIN["/admin/leads<br/>private"]
```

Only one tracking script loads on the site: the Google Tag Manager container. GA4 and any later tags are configured inside GTM, not in the site's code.

---

## 3. Attribution capture

**File:** `artifacts/hvac-website/src/tracking/attribution.ts`

- `getAttribution()` runs once when the app loads, before any navigation can drop the URL parameters.
- On the first page of a browser-tab session it reads `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `gclid`, `fbclid`, plus `landing_page` (path + query) and `document.referrer`.
- It stores them in `sessionStorage["peak_attribution"]` and never overwrites them during that session.
- The values are sent with the lead to `POST /api/leads` and saved on the lead row.

**Effective rule:** first touch within the current tab session. A new tab or a later visit starts fresh. Nothing is stored across sessions.

---

## 4. Event dictionary

All events go through `pushToDataLayer()` in `src/tracking/gtm.ts`.

| Event | Fired by | When | Parameters | Conversion? |
|---|---|---|---|---|
| `page_view` | `trackPageView()` in `TrackingInit` (`App.tsx`) | Every route change (duplicate guard for React StrictMode) | `page_path`, `page_title` | No |
| `phone_click` | `trackPhoneClick()` via the `PhoneLink` component | Click on any `tel:` link | `click_location` | No: an intent signal, not a lead |
| `generate_lead` | `trackLeadGenerate()` on `/thank-you` | Only when a one-time token from a successful save is present | `lead_id`, `value` (150), `currency` ("USD"), `service`, `utm_source`, `utm_medium`, `utm_campaign`, `gclid` (null values omitted) | **Yes: the primary conversion** |

### 4.1 `phone_click` locations

`top_bar`, `header`, `footer`, `mobile_sticky`, `contact_page`, `thank_you`, plus any on Home and Services. Every phone link has `class="phone-cta"` and a unique `id`.

### 4.2 GTM setup rule

Use **one custom-event trigger per event** (`page_view`, `phone_click`, `generate_lead`). Do not also count a `/thank-you` page view or a form-submit click as a conversion. That would double-count.

---

## 5. Lead flow and conversion counting

1. The visitor submits `/contact`. The form validates fields in the browser and disables the button while sending.
2. The site **awaits** `POST /api/leads` (form fields + attribution).
3. **Only on success** (201 with a `lead_id`), it saves `sessionStorage["peak_lead_submitted"] = lead_id` and the service, then navigates to `/thank-you`.
4. `/thank-you` checks for the token. If present, it pushes `generate_lead` and deletes the token. If absent (refresh, back button, direct visit), it pushes nothing.
5. On failure, the visitor stays on the form and sees: "Something went wrong — please call (800) 555-0147."

**Result:** one `generate_lead` per lead actually saved to the database. Leads that fail to save are never counted.

---

## 6. API and data model

| Method and path | Auth | Purpose |
|---|---|---|
| `GET /api/health` | Public | Health check |
| `POST /api/leads` | Public | Validates and saves a lead. 201 `{ success, lead_id }`; 400 invalid; 500 save failed |
| `GET /api/admin/leads` | Admin login (`ADMIN_EMAILS` allowlist) | Leads, newest first |
| `/api/login`, `/api/callback`, `/api/logout`, `/api/auth/user` | — | Replit login for the admin page |

**`leads` table** (`lib/db/src/schema/leads.ts`): `id`, `name`, `phone`, `email`, `service`, `message`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `gclid`, `fbclid`, `landing_page`, `referrer`, `is_test` (default false), `created_at`.

The `users` and `sessions` tables exist only for the admin login. They are not marketing data.

---

## 7. Known limitations and roadmap

| ID | Limitation | Addressed in |
|---|---|---|
| L-01 | Attribution lasts one tab session; no cross-session first/last touch | Module 3 |
| ~~L-02~~ | ~~GTM container configuration isn't stored in the repo~~ | ✅ Closed in 1.3: [`gtm/web-container-v1.json`](gtm/web-container-v1.json) |
| L-03 | Browser-only tracking; ad blockers and Safari limits lose events | Module 4 (server-side GTM) |
| L-04 | No ad-platform conversions (Google Ads, Meta) | Module 5 |
| L-05 | No consent banner or consent mode | Module 6 |
| L-06 | Lead value is a flat 150; no lead status (booked/lost) or job value | Module 7 (offline conversions) |
| L-07 | Phone clicks are intent only; calls aren't tracked | Later module (call tracking) |
| L-08 | No reporting beyond the admin table | Module 8 (BigQuery + Looker Studio) |

**Course modules:** 0 Baseline · 1 Measurement plan · 2 GTM + GA4 · 3 Attribution · 4 Server-side GTM · 5 Ad-platform conversions · 6 Consent · 7 Offline conversions · 8 Reporting · 9 Final case write-up. Each module adds a change-log row and a one-page memo.

---

## 8. Change log

| Date | Version | Change |
|---|---|---|
| 2026-12-02 | 0.1 | First spec of the original full system (custom attribution, platform forwarders, Twilio, dashboards); gaps G-01 to G-15 recorded. |
| 2026-12-02 | 1.0 | **Module 0, Baseline.** Site simplified to 4 public pages plus a private leads page. Removed the audit platform, demo dashboards, seed data, Twilio, all platform forwarders, Notion, the sessions table and localStorage visitor tracking. Fixed G-02 (thank-you double counting) and G-03 (counting leads that failed to save). Phone clicks are no longer stored as leads (G-06). Fake reviews and badges removed; demo banner and `noindex` added. Only GTM loads on the site. |
| 2026-12-02 | 1.1 | **Module 1, Measurement plan.** Added [`measurement-plan.md`](measurement-plan.md): business objective, KPIs and practice targets, conversion definitions and counting rules, funnel, reporting dimensions, UTM naming rules, data owners and reporting cadence. No code changes. |
| 2026-12-02 | 1.2 | **Module 2, GTM + GA4.** Rebuilt container GTM-W7FQJSCX: 4 tags (Google tag with `send_page_view = false` on Initialization; GA4 events `page_view`, `phone_click`, `generate_lead`), 3 custom-event triggers, 6 data layer variables. Removed a duplicate phone-click tag (double counting), form-submit and emergency tags, and unused variables. GA4 page views on browser-history change turned off. 7-row Preview test passed on the published site; published as "Module 2 – GA4 base events". See [`module-2-gtm-ga4.md`](module-2-gtm-ga4.md). L-02 stays open until the container export is added to `docs/gtm/`. |
| 2026-12-02 | 1.3 | Added the GTM container export [`gtm/web-container-v1.json`](gtm/web-container-v1.json) (4 tags, 3 triggers, 6 variables). Closes L-02 (issue #2). Re-export after every published container change. |

## 9. How to review and give feedback

Open a GitHub issue titled `[spec] <section or ID>: <summary>`, or comment on a pull request. Most useful: places where this spec and the code disagree, missing limitations, and better approaches for the upcoming modules.

**Try it:** open the site with `/?utm_source=google&utm_medium=cpc&utm_campaign=practice`, submit the contact form, then check `window.dataLayer` in the browser console and the lead row in `/admin/leads`.
