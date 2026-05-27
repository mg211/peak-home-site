# Rapid Response HVAC: Building an Attribution Stack From Scratch

*A small-business growth project — and what I learned about Google
Tag Manager containers and event-level attribution along the way.*

---

## The problem

Most small home-services businesses — HVAC, electrical, plumbing,
roofing — have a website, a Google Business Profile, maybe a
Facebook page, and a phone number on a magnet. They spend on Google
Ads or boosted posts when they have a slow week, and they hope it
works.

The thing that's almost always missing is **measurement**. They
can't tell you whether the last twenty service calls came from
Google, from a Yelp review, from a yard sign, or from a referral.
The form on the website goes to an inbox. The phone rings. Nobody
ties either back to the ad that paid for it.

That's the gap I wanted to close with this project.

## What I built

I built three surfaces that together act as a working MVP of the
kind of attribution stack a real growth partner would set up.

1. **Rapid Response HVAC marketing site** — a branded, mobile-first
   Vite + React site with an emergency banner, a sticky
   click-to-call button on `tel:+14045803535`, a "Get Free Estimate"
   form, trust signals (★4.9, 1,200+ reviews, 15+ years), and the
   tracking instrumentation already baked in.
2. **Audit & lead-incubation platform** — an internal dashboard that
   scores prospect businesses, captures every lead with full
   marketing context, and runs a drip outreach sequence over time
   instead of one cold blast.
3. **A 39-second animated portfolio video** — eight scenes that walk
   a viewer from a Google search ad to the final database row, so a
   non-technical owner can actually *see* what attribution means.

## What I was learning

This project was a deliberate stretch. Two things I wanted to get
real reps on:

### 1. Google Tag Manager container setup

It's easy to drop a GTM snippet on a site. It's much less obvious
how to design a container that holds up over time. I worked through:

- **dataLayer design** — picking event names (`form_submit`,
  `phone_click`, `page_view`) that map cleanly to business outcomes,
  and the payload shape that survives single-page-app navigations.
- **Triggers and variables** — built-in variables for click URLs and
  classes, custom variables for UTM parameters and visitor IDs, and
  trigger conditions that don't double-fire on React re-renders.
- **Cross-page identity** — a `visitor_id` + `session_id` cookie
  pair so the same person browsing on Monday and submitting on
  Wednesday is still one human in the data.

### 2. Event tracking for attribution

The attribution chain I wanted to prove works like this:

```
ad click  →  ?utm_source=google&utm_medium=cpc&utm_campaign=summer_promo
           →  tracking_sessions row (visitor_id, session_id, UTMs)
           →  form_submit OR phone_click event
           →  leads row (joined back via visitor_id, with type='form' | 'call')
           →  businesses row (the company the lead belongs to)
```

Two flavors of lead share the same attribution path — a form
submission and a click-to-call tap — and they land in the same
table with a `type` column so you can compare them apples-to-apples.

## Technical highlights worth showcasing

- **Click-to-call as a tracked event.** `tel:` links don't normally
  give you analytics. I added a `phone_click` event that fires on
  tap with the full UTM context, then mirrored the inbound
  webhook side so call-completion data closes the loop.
- **Dual lead types in one dashboard.** The leads table shows a
  `Type` column with form / ☎ call badges, and the session-history
  panel shows both events for a single visitor — proof that the
  same person can be tracked across both channels.
- **Schema-level attribution.** The final video scene shows the
  three tables (`tracking_sessions` → `leads` → `businesses`)
  joined together, with `Form submit` and `Call click` bubbles
  flowing into the leads table from below. Boring, in a good way.

## Who this is for

This isn't a pitch for Fortune-500 marketing teams. It's for the
home-services owner who:

- Runs their site on WordPress, Wix, Squarespace, or a one-page
  GoDaddy template.
- Spends somewhere between $500 and $5,000 a month on ads or local
  service ads and isn't sure any of it is working.
- *Knows* they need real measurement but doesn't want to sign a
  big agency retainer they can't justify yet.

Think of this as an **incubator project** — I help you set up the
tracking, fix the obvious bleed (broken forms, mis-tagged calls,
phantom direct traffic), and grow you into the kind of spend where
a bigger agency actually makes sense.

## What's next

If you run a home-services business and any of this sounds like
your situation, I'm offering a free 20-minute attribution audit.
We'll look at your live site, your GTM container (if you have one),
and the last 30 days of conversions, and I'll send you a one-page
fix list — no obligation.

— **Maurice Gibson** · Paid Media Analyst
