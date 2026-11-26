# Fuel backend completion evidence

Review date 2026-11-26. Branch `improve/fuel-completion-2026-11-26`.

## API and persistence contracts

- Web credentials and REST login share account/address throttling, a concurrency limit for password hashes and bounded credentials. A trusted reverse proxy may supply the client IP through X-Real-IP. Changing a password increments the user's session version and deletes API tokens in the same transaction. JWT and bearer authentication check the version. Mobile logout revokes the presented bearer token.
- Workout links require an owned plan or log. Exercise templates may belong to the user or to the system. An unavailable nutrition plan aborts menu generation before replacement. Active-plan selection checks ownership inside a transaction and serializes selections for the same user.
- Diary clients send calendar days as YYYY-MM-DD. Diary entries support owner-scoped edit, soft deletion, restoration and repeat. Legacy rows with a null day key use their UTC storage day until the operator runs the explicit timezone backfill. It preserves original timestamps. Workout weekly totals group by the persisted day key. Historical calorie targets use the weight available on that day and the stored profile settings. A timezone-free weight or birthday may fall on any civil date already reached in UTC+14. Dates after that are rejected independently of the server timezone.
- AI uploads accept one image or up to three frames, with 8 MiB per file and 16 MiB per multipart request. The API starts a 52-second deadline before authentication. Provider requests are sequential within a reservation with a 14-second transport timeout per frame. The HTTP deadline also bounds waiting on database work. PostgreSQL leases expire after 65 seconds. The reservation uses database time after obtaining the advisory lock. Daily user/global quotas reserve the number of submitted frames before invoking the provider.
- Confirmation requires the estimate ID, chosen day, meal type, candidate IDs and gram weights. The server scales nutrition from each stored per-100 g snapshot. Unmatched candidates accept optional manual nutrition, including explicit zero. Claim, log insertion and item statuses share one PostgreSQL transaction. Concurrent/repeated valid submissions return the original created count. A pre-migration estimate known to have been confirmed returns 409 when the original count cannot be recovered.
- Recipe and composite food energy, protein, carbohydrate and fat remain unknown when any ingredient lacks that measurement. Daily responses supply subtotals, a partial-data flag and a null calorie corridor when calorie data is missing. Unmeasured alcohol remains optional. OFF measurements outside the supported numerical range become unknown. Barcode lookup returns 404 for an absent product and 502 for transport or malformed JSON failures.
- A successful `GET /api/ready` requires the successful `20261126000200_known_library_nutrients` migration recorded in PostgreSQL. It returns 200 with `{"ok":true}`, or 503 with `{"ok":false}`, with a 3.5-second response deadline and disabled caching. Liveness remains independent of the database.

## Verification

| Check on the reviewed working tree | Result |
| --- | --- |
| `pnpm --filter @fuel/web test` | 58 passed in 15 files |
| `pnpm --filter @fuel/shared test` | 90 passed in 15 files |
| `pnpm --filter @fuel/web typecheck` and `pnpm --filter @fuel/shared typecheck` | Passed |
| `pnpm --filter @fuel/web exec eslint src/lib src/app/api` | Passed |
| Calendar day, workout weekly trend and nutrition trend tests under UTC, Europe/Volgograd and America/New_York | 14 passed per timezone |
| Weight and birth date validation, including Volgograd midnight and the first UTC+14 midnight second | All eight completion-service tests passed under UTC, Europe/Volgograd and America/New_York. The new regression failed on the previous code in UTC. |
| Pre-fix regression runs | Failed as expected for readiness on an unmigrated database, an AI request stalled on mocked authentication, invalid OFF measurements, workout week boundaries, missing/inaccessible plan selection and OFF product-not-found handling |
| Isolated PostgreSQL API integration | Parent reported 13 successful scenarios, including PostgreSQL quota/lease and mocked provider checks, before the final plan-selection and barcode changes |

## Operational limits

Credential throttling resets with the web process and applies per process. The paid-call quotas are shared across workers, count reserved calls and can include frames skipped after cancellation. They do not measure currency spent. An already-submitted database operation may finish after the HTTP deadline. Selecting the appropriate historical timezone requires operator knowledge. Profile settings have no historical versioning. Existing confirmed AI estimates cannot reconstruct the selected subset when the old application did not store it. QR links reopen the owner's food or recipe when signed in as that owner.

This backend review used mocked HTTP data and unit/type/lint checks. It made no paid calls, changed no Prisma schema or migration, and performed no operation on the user's database. The parent owns deployment, migration, isolated integration and release evidence.
