# [Project name]

_Replace the heading above with the project's name, and this line with one sentence describing what this app does for users._

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

### Attribution Seed Script

Run `pnpm --filter @workspace/api-server run seed:traffic` to populate the database with ~24 sessions and 10 leads spread across four traffic sources: `google/cpc`, `facebook/paid_social`, `organic/google`, and `direct`. Use this whenever the admin dashboard is blank or you need to verify end-to-end attribution is working correctly (session stored → lead attributed → dashboard updated). The script names all test leads with a `[SEED]` prefix so they're distinguishable from real leads. It adds records on top of existing data, never deletes anything. After seeding it calls `/api/admin/overview` and `/api/admin/sources` to verify non-zero sessions/leads per bucket, exiting with code 1 if any required bucket has zero sessions.

**Env vars for the seed script:**
- `API_BASE_URL` — override the default `http://localhost:PORT` target
- `SEED_ADMIN_KEY` — must match the same-named env var in the API server; enables the post-seed `/api/admin/*` verification calls. Set it to any secret string in both places. Without it, verification is skipped with a warning.

Use `-- --dry-run` to log all payloads without writing anything (safe for CI):
`pnpm --filter @workspace/api-server run seed:traffic -- --dry-run`

### Public Demo Admin

The hvac-website exposes auth-less demo versions of the admin dashboard for sharing in docs, decks, and outreach:

- `/demo/admin` — public mirror of `/admin`
- `/demo/admin/leads` — public mirror of `/admin/leads`
- Both pages query `/api/demo/admin/*` (separate router from real `/api/admin`). Every endpoint hard-filters `is_test = true`, so real customer data can never leak.
- Append `?trail=demo-abc123` to pin every chart, table, and feed to one synthetic visitor (Sarah Mitchell) and her full 4-touch journey: Google CPC → Facebook → Email → Direct → form_submit, plus one phone_click.
- The canonical trail is seeded automatically at API server boot via `seedDemoTrail()` (idempotent — re-running is a no-op). Visitor id `d3a51bea-1111-4ddd-9999-7770ab0c0001` is reserved for this trail.
- Real `/admin` remains Replit-Auth-gated. The demo router is rate-limited per IP (120 req/min) and sets `X-Robots-Tag: noindex, nofollow` on every response.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

_Populate as you build — non-obvious choices a reader couldn't infer from the code (3-5 bullets)._

## Product

_Describe the high-level user-facing capabilities of this app once they exist._

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
