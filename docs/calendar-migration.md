# Календарные дни при обновлении Fuel

Новые записи дневника, меню и тренировок содержат `dayKey` формата `YYYY-MM-DD`. Например, выбранное в Волгограде 26 ноября сохраняется как `2026-11-26`, даже если в UTC ещё 25 ноября. Основная миграция добавляет nullable-поле. Значения прежних `date` сохраняются. Пока ключ пуст, при чтении диапазона используется день сохранённого времени в UTC.

## Выбор зоны для истории

Скрипт `apps/web/prisma/backfill-calendar.sql` требует явного параметра `legacy_timezone`. Для старых timestamp ровно в 00:00:00 UTC он берёт исходную календарную дату. Для остальных значений он интерпретирует сохранённое время как UTC и переводит его в указанную IANA-зону. Например, `2026-11-25 21:00:00` при `Europe/Volgograd` получит ключ `2026-11-26`.

Зона прежнего клиента не сохранялась. Сверьте пограничные записи с ожидаемыми пользователем датами. При смешанной истории нескольких зон одна зона может дать неверный день для части строк. В таком случае оставьте заполнение на паузе до выбора правил для этих записей. Настройка часового пояса процесса не запускает backfill.

## Репетиция на восстановленной копии

Используйте оболочку, функцию `fuel_compose` и переменную `restore_db` из [инструкции по восстановлению](../deploy/README.md). Целевая база должна содержать миграцию, добавившую `dayKey`. Если архив старше миграции, сначала примените миграции из собранного образа **к восстановленной копии**. Команда ниже берёт готовый URL внутри контейнера и заменяет только имя базы. Пароль остаётся в окружении дочернего процесса.

```bash
fuel_compose run --rm --no-deps -T migrate node -e '
  const name = process.argv[1];
  if (!/^fuel_restore_[a-zA-Z0-9_]{1,50}$/.test(name)) process.exit(2);
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = "/" + name;
  const result = require("node:child_process").spawnSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    stdio: "inherit", env: { ...process.env, DATABASE_URL: url.toString() }
  });
  process.exit(result.status ?? 1);
' "$restore_db"
```

Дальнейшие команды используют только имя восстановленной базы.

```bash
test -n "$restore_db" && [[ "$restore_db" == fuel_restore_* ]] || exit 1
read -r -p 'IANA-зона прежнего клиента (пример Europe/Volgograd): ' legacy_zone
calendar_psql() {
  fuel_compose exec -T postgres sh -c \
    'exec psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1" -v "legacy_timezone=$2"' \
    sh "$restore_db" "$legacy_zone"
}
calendar_psql <<'SQL'
SELECT count(*) AS missing_diary_days FROM "FoodLog" WHERE "dayKey" IS NULL;
SELECT count(*) AS missing_menu_days FROM "MenuEntry" WHERE "dayKey" IS NULL;
SELECT count(*) AS missing_workout_days FROM "WorkoutLog" WHERE "dayKey" IS NULL;
SQL
calendar_psql < "$FUEL_REPO/apps/web/prisma/backfill-calendar.sql"
```

Повторите три запроса подсчёта. На копии без параллельных записей ожидается ноль по всем трём таблицам. Сверьте дни граничных записей с историей. Скрипт обновляет только строки с `NULL` в `dayKey` в одной транзакции, исходные timestamp не переписывает. Повторный запуск с другой зоной не заменит заполненные ключи.

После успешной репетиции оператор может применить тот же SQL на выбранной рабочей базе с отдельной свежей копией и проверенной зоной. При неизвестном происхождении данных сохраняйте исходные timestamp и резервную копию для последующей проверки.
