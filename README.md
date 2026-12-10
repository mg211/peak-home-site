# Peak Home Services Lab

A working lead-generation site for a **fictional** HVAC and electrical company, used to practice marketing engineering by following one lead through the whole system: click → browser tracking → server tracking → warehouse → models → experiment.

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

### Groundwork (done)

| Module | Business question | Write-up |
|---|---|---|
| Baseline | What do we have? | [spec v1.0](docs/tracking-spec.md) |
| Measurement plan | What counts as success? | [measurement-plan.md](docs/measurement-plan.md) |
| GTM + GA4 | Are we recording what visitors do, once each? | [module-2-gtm-ga4.md](docs/module-2-gtm-ga4.md) |

### Baseline track: "Follow one lead"

Two ~45-minute sessions a week. Each stage ends with a note in `docs/stages/`: what broke, what clicked, enjoyment 1–5.

| # | Stage | Status | Business question | Write-up |
|---|---|---|---|---|
| 1 | Click: UTMs + GA4 channel grouping | 🔄 In progress | Does each visit land in the right channel? | `docs/stages/01-click.md` |
| 2 | Browser: dataLayer + GTM → GA4 | Mostly done (groundwork) | Does the form conversion fire once, at the right time? | `docs/stages/02-browser.md` |
| 3 | Server: server-side GTM, dedupe/event IDs | Planned | Can we trust the data when browsers block tracking? | [#3](https://github.com/mg211/peak-home-lab/issues/3) |
| 4 | Warehouse: events into tables, staging cleanup | Planned | Is the raw data clean enough to model? | `docs/stages/04-warehouse.md` |
| 5 | Models: first- vs last-touch, budget pacing | Planned | Which source gets credit? | [#1](https://github.com/mg211/peak-home-lab/issues/1) |
| 6 | Test: A/B a form, sample size, readout | Planned | Does the change actually win? | `docs/stages/06-test.md` |

### Deep-dive candidates (after the baseline)

Picked after stage 6, based on the stage notes.

| Module | Business question | Issue |
|---|---|---|
| Ad-platform conversions | Are Google Ads and Meta learning from real leads? | [#4](https://github.com/mg211/peak-home-lab/issues/4) |
| Consent | What are we allowed to collect? | [#5](https://github.com/mg211/peak-home-lab/issues/5) |
| Offline conversions | Are we optimizing for jobs or form fills? | [#6](https://github.com/mg211/peak-home-lab/issues/6) |
| Reporting | What's the cost per booked job, by source? | [#8](https://github.com/mg211/peak-home-lab/issues/8) |

The current GTM container is version-controlled in [`docs/gtm/web-container-v1.json`](docs/gtm/web-container-v1.json).

Known limitations are tracked as [issues labeled `tracking-gap`](https://github.com/mg211/peak-home-lab/issues?q=label%3Atracking-gap).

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
| `docs/stages/` | One write-up per baseline stage |
| `docs/conventions/` | Naming rules (UTMs, events) |
| `sql/`, `data/` | Warehouse and model work (stages 4–6) |

## Feedback welcome

Spot something wrong, or know a better approach? Open an issue titled `[spec] <section or issue #>: <summary>`, or comment on an existing [`tracking-gap`](https://github.com/mg211/peak-home-lab/issues?q=label%3Atracking-gap) issue. Most useful: places where the docs and the code disagree, and better fixes for the planned modules.

---

Maurice Gibson · [@mg211](https://github.com/mg211)
