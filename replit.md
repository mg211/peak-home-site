# Peak Home Services — Tracking Practice

A small learning site for marketing data tracking. Peak Home Services is fictional, not a real business.

## Pages
- `/` — Home.
- `/services` — HVAC and electrical descriptions; links to the contact form.
- `/contact` — The only lead form.
- `/thank-you` — Confirmation page.
- `/admin/leads` — Private leads table, newest first. Uses the existing login and `ADMIN_EMAILS` allowlist.
- `/hvac` and `/electrical` redirect to `/services`.

## Three events
- `page_view`: every route change, with `page_path` and `page_title`.
- `phone_click`: every phone link, with `click_location`. A click is not saved as a lead.
- `generate_lead`: only after a successful database save. The thank-you page consumes a one-time `peak_lead_submitted` token so refreshes and direct visits do not count again.

The GTM container is `GTM-W7FQJSCX`. Configure one custom-event trigger per event in GTM; do not also count a thank-you page view or form click as a conversion. The site does not initialize GA4 separately.

The first landing page's campaign parameters, click IDs, and referrer are stored in `sessionStorage["peak_attribution"]` for this tab's session only. There is no cross-session visitor tracking or server forwarding.

## Data
The application has one `leads` table: `id`, `name`, `phone`, `email`, `service`, `message`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `gclid`, `fbclid`, `landing_page`, `referrer`, `is_test` (default false), `created_at`.

The separate `users` and `sessions` tables are required by the existing login. They are not marketing tracking tables.

## API
- `GET /api/health` — health check.
- `POST /api/leads` — validates name, phone, email, and service; saves the lead and returns `{ success: true, lead_id }` with status 201. Invalid data returns 400; a failed save returns 500.
- `GET /api/admin/leads` — protected list, newest first.
- Existing `/api/auth/user`, `/api/login`, `/api/callback`, `/api/logout`, and mobile auth routes support login.

## Run and check
- Use the website and API workflows to run the site.
- `pnpm run typecheck` — check TypeScript.
- `pnpm run build` — check and build.
- `pnpm --filter @workspace/db run push` — apply the development schema.

The API uses `DATABASE_URL`; login uses the existing Replit identity settings and `ADMIN_EMAILS`. Keep `scripts/post-merge.sh`: it installs dependencies and applies the development schema after a merge.

Try `/?utm_source=google&utm_medium=cpc&utm_campaign=practice`, open Contact, and submit a test lead. Inspect the browser's `dataLayer` and the private leads table. All pages are marked noindex. `docs/tracking-spec.md` (v1.0) documents the current tracking system.
