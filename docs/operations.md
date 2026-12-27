# Operations

## Deployment boundary

One Next.js App Router project on Vercel runs the guest and admin UI and all application logic (validation, matching, moderation, analytics, retention) on its Node runtime. Supabase supplies Postgres, Auth, RLS, constraints and atomic RPCs. There are no Supabase Edge Functions or separate API services.

## Environments

| Environment | Next.js | Supabase | Data |
| --- | --- | --- | --- |
| Local | `npm run dev` | Local CLI stack, or an isolated development project | Disposable seeds |
| Vercel Preview | Preview deployment | Isolated development project | Disposable seeds |
| Vercel Production | Production deployment | Production project (`supabase-bole-ladder`) | Real verified directory |

Local and Preview must never point at the Production project. The Vercel–Supabase integration is connected at account level but the `shuk` project currently lists no project-level connector, so confirm the link and environment mapping before the first deployment. Do not apply test seeds to Production.

## Required environment variables

| Variable | Scope | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | All | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | All | Publishable key; safe for the browser, constrained by RLS |
| `SHUK_SIGNING_SECRET` | All | Server-only HMAC key for click receipts and visitor token hashes |
| `CRON_SECRET` | Production | Bearer token Vercel Cron sends to `/api/internal/retention` |

Never commit `.env.local`. The service-role key is only for the local import script; the app and Vercel do not need it, so it must not be added to Vercel.

## Migrations and seeds

```sh
supabase db push --remote=<ref> --skip-vault      # apply migrations
supabase db query --remote=<ref> --file=supabase/seed.sql --yes   # development only
```

Migrations are append-only and timestamp-ordered. Seeds delete and recreate fixtures, so they must never run against Production.

## Administrator provisioning

Hosted Supabase's built-in email service is rate-limited and unsuitable for production invites. Generate the link locally instead; it creates the user, grants membership and prints a single-use URL:

```sh
source .env.local
npm run admin:link -- someone@example.com
```

Send that URL over a private channel. It expires after `auth.email.otp_expiry` (24 hours here) and works once. Re-running the script issues a fresh link for an existing account and never changes an existing password. Public signup is disabled, so this is the only way in.

The recipient opens the generated link, chooses a password on `/admin/accept-invite`, and lands on `/admin/platforms`. Day-to-day login is at `/admin/sign-in`. Every private page and RPC rechecks membership; RLS enforces access again.

`import:launch-directory` writes with the service role but is not an identity: publishing or verifying still requires a signed-in member. Never grant membership from client code or user metadata.

## Directory import

`supabase/launch-directory.json` is the reviewed rendering of the source spreadsheet. The script validates the shape it sends and reports conflicts instead of overwriting unsaved admin edits.

```sh
npm run import:launch-directory -- --dry-run   # report planned changes
npm run import:launch-directory                # one atomic RPC, idempotent
```

The script requires only `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. It refuses to delete an imported platform that is missing from the JSON, skips platforms without source rows, and does nothing when a row is unchanged. Raw spreadsheet labels, source URLs and review notes live in `platform_sources`, which guest and anonymous roles cannot read; public descriptions cannot contain them. Imports never set `verified`; verification is a human action in admin.

## Retention

`vercel.json` schedules `/api/internal/retention` daily at 03:00. The handler requires `CRON_SECRET` and calls `cleanup_measurement()`, which deletes openings and sessions older than 90 days and opt-in visitor records after their retention window.

## Analytics definitions

- Recommendation session: starts when a guest opens an intake.
- Conversion: sessions with at least one recommendation ÷ started sessions.
- Click-through: sessions with at least one external opening ÷ sessions with recommendations.
- Repeat usage: opted-in visitors with a second session within 30 days ÷ opted-in visitors whose 30-day window has completed.
- Successful Match Rate: “Yes” ÷ all feedback answers, shown with the response count.
- Rates with a zero denominator display “Not enough data”.

Periods use Europe/Berlin.
