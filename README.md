# Peak Home Services — demo website

The code for a lead-generation website for **Peak Home Services**, a fictional HVAC and electrical company in metro Atlanta. The site is built and hosted in Replit.

> Peak Home Services is not a real business. All traffic is simulated and no ad spend is involved.

**Live demo:** [rapid-response-site.replit.app](https://rapid-response-site.replit.app)
**Tracking notes, spec and lab work:** [mg211/peak-home-lab](https://github.com/mg211/peak-home-lab)

## What's here

| Path | What's there |
|---|---|
| `artifacts/hvac-website/` | React site; tracking code in `src/tracking/` |
| `artifacts/api-server/` | Express API (`POST /api/leads`, admin leads list) |
| `lib/db/` | Database schema (Drizzle) |

## Tracking in one line

The site loads Google Tag Manager (`GTM-W7FQJSCX`), which sends `page_view`, `phone_click` and `generate_lead` to GA4. `generate_lead` fires only after a lead is saved to the database, once per lead. Full details are in the [tracking spec](https://github.com/mg211/peak-home-lab/blob/main/reference/tracking-spec.md).

---

Maurice Gibson · [@mg211](https://github.com/mg211)
