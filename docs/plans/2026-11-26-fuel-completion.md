# Fuel completion implementation plan

Approved scope: the user's 2026-11-26 request implements every recommendation in the read-only audit. Audit evidence lives at C:/Moonsh1ne/Code/reports/Fuel-audit-2026-11-26. Subsequent authorization includes commits, pushes and bounded paid AI verification. No public hosting exists; no VPS/store publication is authorized or claimed.

## Architecture and constraints

Preserve the pnpm monorepo, Next.js web/API, Expo client, shared calculation package, PostgreSQL, current graphite/amber identity and all existing features. Reuse the clean existing checkout on a feature branch; do not create another checkout or discard existing commits/data. No credential output or global configuration changes. Meaningful regression tests precede logic fixes. Production claims require real evidence. Schema changes are additive where practical; backup before applying local migrations, never reset or reseed the user's database.

## Shared contracts

- Calendar days travel between clients and API as validated YYYY-MM-DD strings. Keep original timestamps during migration; documented legacy handling and timezone tests are required.
- AI candidates carry stable item identifiers, original per-100g data and provenance. Portion editing recomputes all values. Manual/unknown nutrition stays visibly unknown and is explicitly editable. Confirm accepts chosen date/meal type and is ownership checked, server calculated, transactional and idempotent.
- Logout revokes server API token, clears native identity/cache and pending requests. Password change revokes old sessions/API access. User-owned related IDs must be validated.
- Existing app data survives; integration/paid checks use separate disposable test identities or intercepted requests, clean up in finally, and never print authentication data.

## Tasks and owners

- [ ] Backend: auth/API throttling, owner relations, session/token revocation; AI recalculation/idempotency/manual data, bounded paid budget/concurrency/timeouts; calendar-day contract, bounded validation, edit/restore diary, recipe detail deep link API and ready/liveness probes. Owner backend agent: apps/web/src/lib, apps/web/src/app/api, apps/web/prisma, packages/shared. Tests include two-user ownership, retries/concurrency, portion changes, missing data and timezone boundaries.
- [ ] Web UI: daily action and recent/repeat food flow; clear navigation and library-first recipes; correct empty/unknown/historical states; edit/undo diary; responsive ingredient/workout/calendar layouts320px+; labels/headings/contrast/keyboard/reduced motion; AI date/meal/manual/provenance UI matching backend contract. Owner UI agent: apps/web/src/components, apps/web/src/app/(app), apps/web/src/app/globals.css. Coordinate new actions/API names with backend, don't edit backend/shared files.
- [ ] Native: user-scoped query keys/cancellation/clearing, server logout/401, load profile values, historical diary, AI recomputation/manual/date/meal controls, recipe QR screen and barcode/deep-link flows, clear errors/offline behavior and accessible layouts. Owner mobile agent: apps/mobile only. Parent controls package dependency versions/lockfile; coordinate contract with backend.
- [ ] Tooling and operations: fix web typecheck and root scripts, compatible patched dependencies and pnpm lock; CI unit/lint/typecheck/build/browser; isolated API integration and non-paid smoke default; deterministic Docker migration job/fail-fast/readiness, HTTP-first TLS bootstrap, Polza env, upload limits, .dockerignore, backup/restore and tested docs; native export/build configuration. Owner parent: root/package manifests/lockfile, .github, deploy, scripts and docs. Never run destructive operations on the existing DB.
- [ ] Integration: review cross-owner interfaces, regression suites, build and browser matrix320/390/768/1440 both themes; database migration on isolated DB plus backed-up local migration; clean Docker smoke and backup/restore; Expo bundles/device tooling where locally available; 1 photo + at most3 video-frame provider calls after mocked AI tests pass; separate fresh code review; fix issues until checks pass.
- [ ] Release: update feature matrix, operating docs and remaining physical-device/store requirements; logical English commits, push authorized branch, verify remote commit. No external server/store deployment.

## Review focus

Account switching and stale in-flight requests; concurrent AI confirmation; zero vs unknown nutrition; historical dates across UTC/+03/-05; mobile320px with long Russian labels; initial blank database/first certificate; provider failures/quotas and no accidental paid smoke; migrations preserve old logs.

## Acceptance

All workspace checks include web. Core tests cover data written to DB as well as pure formulas. Static and runtime screenshots demonstrate usable mobile forms and states. The final report distinguishes passed checks, unavailable hardware/service checks and actual remaining defects.
