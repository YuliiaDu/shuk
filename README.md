# SHUK

Munich secondhand discovery. One Next.js app on Vercel serves the guest and admin interfaces and runs business logic on the server. Supabase provides Postgres and admin authentication, not a separate application backend.

## Local setup

Use Node.js 24, npm, and Docker Desktop (or Podman with a Docker-compatible socket). Start the container runtime before starting Supabase. Run commands from the repository root:

```sh
npm ci
npx --no-install supabase start
npx --no-install supabase db reset --local
npx playwright install chromium
npm run dev
```

The CLI is pinned in the lockfile. Use only disposable data for local resets and never link local validation to Production. Copy `.env.example` to `.env.local` and set the connection reported by `npx --no-install supabase status` (or an isolated development project). Also set a server-only `SHUK_SIGNING_SECRET`. Do not commit credentials. The app is available at `http://localhost:3000`.

Docker is not required when validating against an isolated development project: `npx --no-install supabase db push --remote=<ref> --skip-vault` applies migrations and `npx --no-install supabase db query --remote=<ref> --file=supabase/seed.sql --yes` loads fixtures. See [docs/operations.md](./docs/operations.md).

Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`, and `npm run test:e2e` (Playwright builds and serves the production bundle). Stop local containers with `npx --no-install supabase stop` when finished.

## Styling and analytics charts

The shared design tokens and existing guest/admin styles live in `src/app/globals.css`. Tailwind CSS 4 is available for incremental component work with the `tw:` prefix; Tailwind preflight is intentionally excluded so it cannot reset the existing design. Responsive variants follow the prefix, for example `tw:lg:grid-cols-2`. The admin analytics charts use Recharts and include expandable data tables as an accessible alternative.

## Public catalog caching

Guest taxonomy and catalog reads use short-lived Next.js data caches. Successful platform lifecycle, verification, taxonomy, and ranking edits invalidate the corresponding tags immediately. The intake pages prerender every 60 seconds; `loadTaxonomy` refreshes every 5 minutes and `loadCatalog` every 30 seconds as a fallback. Do not cache Auth- or membership-dependent admin reads this way. `adminAccess` is only deduplicated within one request using React `cache`.

Vercel functions run in `fra1` to stay close to the hosted Supabase region.

## Vercel deployment boundary

Reuse the existing Vercel–Supabase integration. Before deploying, verify SHUK is linked at project level and Preview and Production are mapped to different Supabase environments. Set the Production Site URL and allowlist exact callback URLs on its Supabase project; configure Preview callbacks only on the non-production project. No separate API or Supabase Edge Function deployment is needed.

In either discovery journey, guests can select multiple actions; a destination qualifies when it supports at least one selected action and category, subject to restrictions. Leaving categories or platform languages unselected includes all enabled choices. Platform-language choices influence ranking rather than excluding other languages. The guest interface follows the device's light or dark color preference.
