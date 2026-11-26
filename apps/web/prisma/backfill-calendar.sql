-- psql -v ON_ERROR_STOP=1 -v legacy_timezone=Europe/Volgograd -f backfill-calendar.sql
-- Explicit operator choice. UTC midnight from date-only clients already encodes the civil day.
-- Non-midnight timestamps may represent browser-local midnight. Preserve every original timestamp.
BEGIN;
CREATE FUNCTION pg_temp.fuel_legacy_day(stamp timestamp, zone text) RETURNS text
LANGUAGE SQL STABLE STRICT AS $fn$
 SELECT to_char(CASE WHEN stamp::time = time '00:00' THEN stamp
 ELSE (stamp AT TIME ZONE 'UTC') AT TIME ZONE zone END, 'YYYY-MM-DD')
$fn$;
SELECT now() AT TIME ZONE :'legacy_timezone';
UPDATE "FoodLog" SET "dayKey" = pg_temp.fuel_legacy_day("date", :'legacy_timezone') WHERE "dayKey" IS NULL;
UPDATE "MenuEntry" SET "dayKey" = pg_temp.fuel_legacy_day("date", :'legacy_timezone') WHERE "dayKey" IS NULL;
UPDATE "WorkoutLog" SET "dayKey" = pg_temp.fuel_legacy_day("date", :'legacy_timezone') WHERE "dayKey" IS NULL;
COMMIT;
