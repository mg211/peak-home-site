# Measurement Plan — Peak Home Services Demo

| | |
|---|---|
| **Module** | 1 of 9: Measurement plan |
| **Owner** | Maurice Gibson ([@mg211](https://github.com/mg211)) |
| **Date** | 2026-12-02 |
| **Related** | [`tracking-spec.md`](tracking-spec.md) (how it's built) |

> Peak Home Services is a fictional HVAC and electrical company. Targets below are **practice assumptions**, not industry benchmarks.

---

## 1. Business objective

**Book more profitable HVAC and electrical jobs in Metro Atlanta from paid and organic marketing.**

The business doesn't make money from clicks, sessions or form fills. It makes money from booked jobs. Every metric below exists to explain or predict booked jobs and what they cost.

---

## 2. Goals and KPIs

| Goal | KPI | Definition | Practice target |
|---|---|---|---|
| **1. Generate leads** | Leads | Form leads saved to the database (`generate_lead`) | 40 / month |
| | Cost per lead (CPL) | Ad spend ÷ leads | ≤ $60 |
| | Lead conversion rate | Leads ÷ sessions | ≥ 4% |
| **2. Turn leads into jobs** | Booked-job rate | Booked jobs ÷ leads | ≥ 35% |
| | Cost per booked job | Ad spend ÷ booked jobs | ≤ $175 |
| **3. Grow efficiently** | Return on ad spend (ROAS) | Booked-job revenue ÷ ad spend | ≥ 8× |
| | Marketing cost share | (Ad spend + fees) ÷ booked-job revenue | ≤ 12% |

**North-star metric:** cost per booked job, by source.
CPL is the early warning. Cost per booked job is the verdict.

### Worked example: a fictional month

*All numbers are made up, to show how the KPIs are calculated and read.*

**Inputs for November:** $2,400 ad spend · $500 management fee · 1,000 sessions · 40 leads · 14 booked jobs · $1,200 average job value

| KPI | Calculation | Result | vs. target |
|---|---|---|---|
| Leads | — | 40 | ✅ Met (40) |
| Cost per lead | $2,400 ÷ 40 | $60 | ✅ Met (≤ $60) |
| Lead conversion rate | 40 ÷ 1,000 | 4.0% | ✅ Met (≥ 4%) |
| Booked-job rate | 14 ÷ 40 | 35% | ✅ Met (≥ 35%) |
| Cost per booked job | $2,400 ÷ 14 | $171 | ✅ Met (≤ $175) |
| ROAS | (14 × $1,200) ÷ $2,400 = $16,800 ÷ $2,400 | 7.0× | ❌ Below (≥ 8×) |
| Marketing cost share | ($2,400 + $500) ÷ $16,800 | 17.3% | ❌ Above (≤ 12%) |

**The same month, split by source:**

| Source | Spend | Leads | CPL | Booked jobs | Cost per booked job | Revenue | ROAS |
|---|---|---|---|---|---|---|---|
| Google Ads | $1,500 | 25 | $60 | 10 | **$150** | $12,000 | 8.0× |
| Meta | $900 | 15 | $60 | 4 | **$225** | $4,800 | 5.3× |
| **Total** | $2,400 | 40 | $60 | 14 | $171 | $16,800 | 7.0× |

**How to read it:** both sources cost the same per lead, so a CPL-only report says they're equal. Cost per booked job shows Google Ads leads turn into jobs far more often. The next move is to shift budget from Meta to Google Ads, or fix Meta's lead quality (a different offer or audience). Lead volume is on target; the misses are in efficiency, so more leads at the same quality won't fix ROAS.

---

## 3. Conversion definitions

| Conversion | Definition | How it's measured | Type | Counted | Value | Status |
|---|---|---|---|---|---|---|
| **Lead (form)** | A contact form saved to the database | `generate_lead` on `/thank-you` with a one-time token | **Primary** | Once per saved lead | $150 placeholder | ✅ Live (Module 0) |
| **Phone click** | Click on any phone link | `phone_click` with `click_location` | Secondary (intent only) | Every click | None | ✅ Live |
| **Qualified call** | Inbound call of 60 seconds or more | Call tracking | **Primary** | Once per call | $150 placeholder | ⏳ Later module |
| **Booked job** | A lead that became a scheduled job | Lead status in CRM → offline conversion upload | **Primary (for bidding)** | Once per job | Actual job value | ⏳ Module 7 |

**Counting rules:**
1. One conversion per real-world outcome. Never count a page view, a button click *and* an event for the same lead.
2. Ad platforms optimize toward primary conversions only. Phone clicks stay secondary.
3. Leads saved with `is_test = true` are excluded from every report.

---

## 4. Funnel

| Stage | Metric | Source |
|---|---|---|
| 1. Visit | Sessions, by source / medium / campaign | GA4 |
| 2. Engage | Phone clicks, Services page views | GA4 |
| 3. Lead | Form leads + qualified calls | Leads table, GA4, call tracking (later) |
| 4. Book | Booked jobs | CRM / lead status (Module 7) |
| 5. Revenue | Job value | CRM (Module 7) |

The biggest blind spot today is stages 4–5. Until lead status exists, the business can see what marketing *costs* but not what it *earns*.

---

## 5. Dimensions for slicing reports

| Dimension | Why it matters | Captured today? |
|---|---|---|
| Source / medium / campaign | Which channel and campaign earns the credit | ✅ UTMs on each lead |
| Click ID (`gclid`, `fbclid`) | Sending conversions back to Google and Meta | ✅ Stored on each lead |
| Landing page | Which page starts journeys that convert | ✅ |
| Service (HVAC / electrical / both) | Different job values and margins | ✅ |
| Phone click location | Which call buttons get used | ✅ |
| Device | Mobile visitors call; desktop visitors fill forms | ⏳ GA4 (Module 2) |
| City / ZIP | Where to spend locally | ⏳ Future form field |

**UTM naming rules** (lowercase, underscores, no spaces):
`utm_source` = platform (`google`, `facebook`, `nextdoor`) · `utm_medium` = channel type (`cpc`, `paid_social`, `email`, `referral`) · `utm_campaign` = `{service}_{geo}_{offer}`, e.g. `ac_repair_atl_summer`.

---

## 6. Data sources and owners

| Source | Holds | Owner |
|---|---|---|
| GTM web container `GTM-W7FQJSCX` | Event and tag rules | Marketing (Maurice) |
| GA4 | Sessions, events, channels | Marketing |
| Leads table (`/admin/leads`) | Every saved lead, with attribution | Business owner / office |
| Google Ads, Meta | Spend, clicks, platform conversions | Ads manager |
| CRM / lead status *(Module 7)* | Booked / lost, job value | Office staff |

---

## 7. Reporting cadence

| Cadence | Report | Questions it answers |
|---|---|---|
| Weekly | One-page scorecard | Leads, CPL and booked jobs vs. target. Anything broken? |
| Monthly | Channel review | Cost per booked job by source. Where should next month's budget go? |
| Quarterly | Strategy review | Are targets right? Which new channel or test is next? |

**Data QA every week:** compare leads in the database vs. `generate_lead` in GA4 vs. conversions in each ad platform. A gap over ~10% means tracking is broken. Investigate before any budget decision.

---

## 8. Assumptions and open questions

- Average job value is assumed at ~$1,200 for practice (repairs are lower, installs much higher). Real values come in Module 7.
- The $150 lead value is a placeholder until booked-job rates are known.
- Open question: should a phone click count toward CPL before call tracking exists? **Decision: no.** Clicks aren't calls.

---

## 9. How later modules build on this plan

| Module | What it adds to this plan |
|---|---|
| 2 GTM + GA4 | Starts measuring stages 1–3 in GA4 |
| 3 Attribution | Fixes source credit across visits |
| 4 Server-side GTM | Makes stage 1–3 counts more complete |
| 5 Ad-platform conversions | Sends primary conversions to Google Ads and Meta |
| 6 Consent | Defines what's allowed to be measured |
| 7 Offline conversions | Adds stages 4–5: booked jobs and revenue |
| 8 Reporting | Builds the weekly scorecard from §7 |
