# Launch validation

Validated 2026-12-26 against the isolated Supabase development project (`shuk-development`) and a local production build (`next build` + `next start`). No Production deploy or Production data was touched.

## Automated results

| Check | Command | Result |
| --- | --- | --- |
| Lint | `npm run lint` | Pass |
| Types | `npm run typecheck` | Pass |
| Rule and metric units | `npm run test:unit` | 11 pass |
| Browser journeys, admin, submissions, measurement, a11y | `npm run test:e2e` | 22 pass (Chromium; 320 and 393 px; axe WCAG 2.2 AA) |

## Story evidence

- **Pass it on**: Ukrainian homepage → intake → results shows the eligible Telegram community and charity, hides draft, inactive, wrong-city, wrong-action and donation-only fixtures, discloses the charity's kids-shoes rule, and marks links external. Edit search restores criteria.
- **Find it**: German mobile flow returns only free-capable places for Get for free; language switch keeps the journey; a non-matching action/category pair returns a true empty state rather than an error.
- **Directory**: Guests are redirected from `/admin`; anonymous REST reads of `platforms` return 401; an admin filters, verifies, deactivates and republishes a platform and guest recommendations change accordingly; incomplete publication and out-of-range weights are refused with readable errors.
- **Submissions**: A guest suggestion is accepted to a private queue and never appears publicly; feedback records Yes/Not really with the chosen answer confirmed; drafts survive validation failure.
- **Measurement**: A rejected telemetry call never blocks the external link; consent is opt-in, `HttpOnly`, and revocable; a forged receipt is rejected with 400. Unit tests cover zero-denominator “Not enough data”.

## Manual and Figma review

- Homepage, intake and results were rendered at 393 px and compared with the linked Figma MVP frames: header, language chips, headline with italic accent word, journey cards, how-it-works, chips, select, primary button, search summary, card structure, status badge with check mark, and restriction notice follow the design. Intentional deviations: taxonomy terms render in form order rather than icon order; primary link labels wrap instead of truncating (required by the handoff).
- Not yet performed: 200% browser zoom, real screen-reader walkthrough, 50+ verified destinations, native Ukrainian/German copy review, Vercel Preview deployment, SC-001 usability sessions and SC-002 timed mobile runs.

## Open launch gates

1. Real directory: fixtures only; 0 of 50+ verified destinations. See [launch-directory.md](./launch-directory.md).
2. Ukrainian and German copy needs native review.
3. Vercel Preview with a separate non-production Supabase environment must be validated before release.
4. Successful Match Rate baseline needs the first month of real feedback.
