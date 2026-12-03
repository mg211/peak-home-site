# Module 2 — Google Tag Manager + GA4

| | |
|---|---|
| **Module** | 2 of 9 |
| **Status** | In progress |
| **Owner** | Maurice Gibson ([@mg211](https://github.com/mg211)) |
| **Started** | 2026-12-02 |
| **Builds on** | [`measurement-plan.md`](measurement-plan.md) §3–§5 · [`tracking-spec.md`](tracking-spec.md) §4 |

## Business question

**Are we recording what visitors do, once each, in GA4?**

The site already pushes three events to the `dataLayer`. Nothing reaches GA4 until the GTM container has tags for them. This module wires that up and proves every event arrives exactly once.

**Accounts:** GTM container `GTM-W7FQJSCX` · GA4 web stream `G-VNRY5YTW3W`

---

## Step 1 — Prepare GA4 (5 min)

1. GA4 → **Admin → Data streams →** your web stream → **Enhanced measurement → ⚙️ (Page views) → Show advanced settings**.
2. **Untick "Page changes based on browser history events."**
   *Why:* the site is a single-page app, and it already sends its own `page_view` on every route change. Leaving this on would count every page twice.
3. Leave the other enhanced measurement options at their defaults.

## Step 2 — Create variables in GTM (10 min)

GTM → **Variables → User-Defined Variables → New → Data Layer Variable**. Create one for each row:

| Variable name | Data Layer Variable Name |
|---|---|
| `DLV - page_title` | `page_title` |
| `DLV - click_location` | `click_location` |
| `DLV - lead_id` | `lead_id` |
| `DLV - value` | `value` |
| `DLV - currency` | `currency` |
| `DLV - service` | `service` |

Also check that the built-in variable **Page URL** is enabled (**Variables → Configure**).

## Step 3 — Create triggers (5 min)

**Triggers → New → Custom Event.** One per event, each set to fire on **All Custom Events** matching the name exactly:

| Trigger name | Event name |
|---|---|
| `CE - page_view` | `page_view` |
| `CE - phone_click` | `phone_click` |
| `CE - generate_lead` | `generate_lead` |

## Step 4 — Create tags (15 min)

| Tag name | Tag type | Settings | Trigger |
|---|---|---|---|
| `GA4 - Google tag` | Google tag | Tag ID `G-VNRY5YTW3W`. **Configuration settings:** `send_page_view` = `false` | **Initialization - All Pages** |
| `GA4 - page_view` | GA4 Event | Measurement ID `G-VNRY5YTW3W` · Event name `page_view` · Parameters: `page_location` = `{{Page URL}}`, `page_title` = `{{DLV - page_title}}` | `CE - page_view` |
| `GA4 - phone_click` | GA4 Event | Event name `phone_click` · Parameter: `click_location` = `{{DLV - click_location}}` | `CE - phone_click` |
| `GA4 - generate_lead` | GA4 Event | Event name `generate_lead` · Parameters: `value` = `{{DLV - value}}`, `currency` = `{{DLV - currency}}`, `service` = `{{DLV - service}}`, `lead_id` = `{{DLV - lead_id}}` | `CE - generate_lead` |

**Why `send_page_view = false`:** the Google tag would otherwise send its own page view on load, on top of the site's `page_view` event. One source per event (measurement plan, counting rule 1).

**What's deliberately *not* sent:** names, emails and phone numbers. GA4 doesn't allow personal data.

## Step 5 — Test in Preview mode (15 min)

1. GTM → **Preview**. Enter the site URL with practice tags:
   `<site-url>/?utm_source=google&utm_medium=cpc&utm_campaign=ac_repair_atl_practice`
   *(If the published site is still offline, use the Replit development URL while the app is running.)*
2. In a second tab, open GA4 → **Admin → DebugView**.
3. Run the test script and fill in the result column:

| # | Action | Expected in Tag Assistant | Expected in DebugView | Result |
|---|---|---|---|---|
| 1 | Load the home page | `GA4 - Google tag` once; `GA4 - page_view` once | 1 × `page_view` | |
| 2 | Click **Services** | `GA4 - page_view` once | 1 × `page_view`, page_location `/services` | |
| 3 | Click the header phone button | `GA4 - phone_click` once | `phone_click`, click_location `header` | |
| 4 | Submit the contact form with test details | `GA4 - generate_lead` once on `/thank-you` | 1 × `generate_lead`, value 150, currency USD | |
| 5 | Refresh `/thank-you` | `page_view` only, **no** `generate_lead` | No new `generate_lead` | |
| 6 | Open `/thank-you` directly in a new tab | `page_view` only | No `generate_lead` | |
| 7 | Submit the form with a blank name | No tags (form blocks it) | Nothing new | |

**Pass rule:** every row matches. Any duplicate means a trigger or setting is wrong. Fix it before publishing.

**Clean-up:** in `/admin/leads`, note the test lead's ID. Later reports must exclude test leads.

## Step 6 — Publish and mark the key event (5 min)

1. GTM → **Submit**. Version name: `Module 2 – GA4 base events`. Description: list the 4 tags, 3 triggers and 6 variables.
2. GA4 → **Admin → Events**. After `generate_lead` appears (it can take up to 24 hours), mark it as a **key event**. Leave `phone_click` as a normal event.
3. GA4 → **Admin → Custom definitions → Create custom dimension** (event scope) for `click_location` and `service`. Don't register `lead_id`: it's unique per lead and only needed for joining data later.

## Step 7 — Document it (15 min)

1. GTM → **Admin → Export Container** → choose the published version → download the JSON.
2. Add it to the repo as `docs/gtm/web-container-v1.json`. This closes limitation **L-02**.
3. Fill in the results table above and change this doc's status to **Complete**.
4. Add a row to the change log in `tracking-spec.md` (version 1.2).
5. Write the memo below.

---

## Module memo (fill in when done)

**What I built:** …

**What I tested and the results:** …

**What I learned:** (for example, why `send_page_view = false` and the browser-history setting matter on a single-page app) …

**What's still missing:** cross-visit attribution (Module 3), browser-blocking losses (Module 4), ad-platform conversions (Module 5).
