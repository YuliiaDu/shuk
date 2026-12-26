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

Never commit `.env.local`. Service-role keys are unnecessary for the app and must not be added to Vercel.

## Migrations and seeds

```sh
supabase db push --remote=<ref> --skip-vault      # apply migrations
supabase db query --remote=<ref> --file=supabase/seed.sql --yes   # development only
```

Migrations are append-only and timestamp-ordered. Seeds delete and recreate fixtures, so they must never run against Production.

## Administrator provisioning

1. Create the user in Supabase Auth (invite or admin API). Public signup is disabled.
2. Insert `admin_memberships(user_id, active = true)` for that user.

Login is at `/admin/sign-in`. Every private page and RPC rechecks membership; RLS enforces access again.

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
