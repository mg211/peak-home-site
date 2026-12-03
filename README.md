# Peak Home Services — Marketing Tracking Lab

A working lead-generation site for a **fictional** HVAC and electrical company, used to practice marketing data engineering step by step: event tracking, attribution, conversion counting, server-side tagging, ad-platform conversions and reporting.

> Peak Home Services is not a real business. All traffic is simulated and no ad spend is involved.

**Live demo:** [rapid-response-site.replit.app](https://rapid-response-site.replit.app) · **Tracking spec:** [`docs/tracking-spec.md`](docs/tracking-spec.md) · **Measurement plan:** [`docs/measurement-plan.md`](docs/measurement-plan.md)

---

## Why this exists

I'm a paid media analyst building toward marketing engineering. Ad accounts are only as good as the conversion data behind them, and most small-business setups count leads wrong: duplicate tags, conversions that fire before a lead is saved, page views counted twice. This repo is where I build the measurement layer properly, document every decision, and keep a record of what changed and why.

## How the data moves today

```mermaid
flowchart LR
    V["Visitor"] --> SITE["Site<br/>/ · /services · /contact · /thank-you"]
    SITE -->|"dataLayer events"| GTM["GTM web container<br/>GTM-W7FQJSCX"]
    GTM --> GA4["GA4"]
    SITE -->|"POST /api/leads"| API["Express API"]
    API --> DB[("Postgres<br/>leads")]
    DB --> ADMIN["/admin/leads<br/>private"]
```

| Event | When it fires | Counts as |
|---|---|---|
| `page_view` | Every page change | — |
| `phone_click` | Any phone link | Intent signal, not a lead |
| `generate_lead` | Only after the lead is saved to the database, once per lead | **Primary conversion** |

Full details: [tracking spec §4–§5](docs/tracking-spec.md).

## Progress

| # | Module | Status | Business question | Write-up |
|---|---|---|---|---|
| 0 | Baseline | ✅ Done | What do we have? | [spec v1.0](docs/tracking-spec.md) |
| 1 | Measurement plan | ✅ Done | What counts as success? | [measurement-plan.md](docs/measurement-plan.md) |
| 2 | GTM + GA4 | ✅ Done | Are we recording what visitors do, once each? | [module-2-gtm-ga4.md](docs/module-2-gtm-ga4.md) |
| 3 | Attribution | Planned | Which source gets credit? | [#1](https://github.com/mg211/peak-home-tracking/issues/1) |
| 4 | Server-side GTM | Planned | Can we trust the data when browsers block tracking? | [#3](https://github.com/mg211/peak-home-tracking/issues/3) |
| 5 | Ad-platform conversions | Planned | Are Google Ads and Meta learning from real leads? | [#4](https://github.com/mg211/peak-home-tracking/issues/4) |
| 6 | Consent | Planned | What are we allowed to collect? | [#5](https://github.com/mg211/peak-home-tracking/issues/5) |
| 7 | Offline conversions | Planned | Are we optimizing for jobs or form fills? | [#6](https://github.com/mg211/peak-home-tracking/issues/6) |
| 8 | Reporting | Planned | What's the cost per booked job, by source? | [#8](https://github.com/mg211/peak-home-tracking/issues/8) |
| 9 | Case study | Planned | What changed, and what was it worth? | — |

The current GTM container is version-controlled in [`docs/gtm/web-container-v1.json`](docs/gtm/web-container-v1.json).

Known limitations are tracked as [issues labeled `tracking-gap`](https://github.com/mg211/peak-home-tracking/issues?q=label%3Atracking-gap).

## Highlights so far

- **Fixed double counting:** the inherited GTM container had two tags on the same phone-click trigger, so every call click counted twice. Rebuilt it as 4 tags, 3 triggers, 6 variables.
- **Leads count only when saved:** the form waits for the database to confirm before the thank-you page fires `generate_lead`, and a one-time token stops refreshes from counting again.
- **Tested before publishing:** a 7-row Preview test with screenshots in [`docs/qa/module-2/`](docs/qa/module-2/).

## Repo map

| Path | What's there |
|---|---|
| `artifacts/hvac-website/` | React site; tracking code in `src/tracking/` |
| `artifacts/api-server/` | Express API (`POST /api/leads`, admin leads list) |
| `lib/db/` | Database schema (Drizzle) |
| `docs/` | Spec, measurement plan, module guides, test evidence |

## Feedback welcome

Spot something wrong, or know a better approach? Open an issue titled `[spec] <section or issue #>: <summary>`, or comment on an existing [`tracking-gap`](https://github.com/mg211/peak-home-tracking/issues?q=label%3Atracking-gap) issue. Most useful: places where the docs and the code disagree, and better fixes for the planned modules.

---

Maurice Gibson · [@mg211](https://github.com/mg211)
