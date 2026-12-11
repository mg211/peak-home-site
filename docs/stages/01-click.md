# Stage 1: Click — working notes

Rough notes, logged session by session. Session 5 turns them into the stage write-up.

## Session 1 — Setup (Dec 11, 2026)

**Done**
- Repo renamed `peak-home-tracking` → `peak-home-lab`; real folders added; duplicate `README.MD` removed (PR #9 merged)
- GA4 collecting on the live site, confirmed in Realtime from my phone on cellular

**Findings**
1. **How tracking loads:** GTM only (`GTM-W7FQJSCX`): the `gtm.js` script plus the `<noscript>` fallback, no direct `gtag/js?id=G-`. GA4 runs as a tag inside the container, so no double page views.
2. **Paid Search without Google Ads:** Traffic acquisition (Nov 13–Dec 10) showed 1 Paid Search session even though there's no Ads account. GA4 assigned the channel from the UTM alone (likely a Module 2 test link with `utm_medium=cpc`).
3. **First user source ≠ this visit:** Realtime showed `google` for a direct visit. "First user source" is how that device first ever reached the site, not this session. Three scopes: first user / session / event. (Matters in Stage 5.)
4. **`generate_lead` fired but wasn't a key event.** Key events showed "No data available," so conversions were reporting as zero. Marked it under Admin → Data display → Key events. After a new test lead: `generate_lead` 3, Key events 1. Marking only counts forward; earlier leads stay unconverted.
   - Almost created a *new* `generate_lead` from `form_submit` + URL. That would have double-counted every lead. Fix = mark the existing event, don't recreate it.
5. **Duplicate-lead protection works:** 4 thank-you views vs 3 `generate_lead`. A reload didn't count as a second lead (one-time token).

**Evidence to save:** before/after Realtime screenshots → `docs/qa/stage-1/`

**What clicked:** 
**What confused me:** 

## Rapid Response cleanup list
- [ ] GA4 data stream still named "Rapid Response" (Admin → Data streams)
- [ ] Live URL `rapid-response-site.replit.app` (Replit deployment rename; then update README + `docs/module-2-gtm-ga4.md`)
- [ ] `exports/rapid-response-portfolio-blog.docx`
- [x] GA4 account/property renamed to Peak Home Lab
