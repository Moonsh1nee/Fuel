# Fuel на одном хосте с Docker Compose

Сервисы запускаются в порядке PostgreSQL → миграции → web → nginx. SQL-миграции и Prisma CLI из lockfile входят в образ задачи `migrate`. Она запускает `prisma migrate deploy` один раз и завершается. Web начинает работу только после её успешного завершения. Образ web запускает standalone-сервер Next.js, а nginx ожидает готовности web. Порты PostgreSQL и web наружу в этом Compose-файле не опубликованы.

Ниже команды Bash для Linux с Docker Engine и Compose v2. Предполагается, что выбранная версия репозитория уже находится в `/opt/fuel/repo`. Файл с настройками, резервные копии и тома остаются за пределами checkout. Публичный сервер и домен под эти инструкции не выделялись.

## Первый запуск на loopback

В одной оболочке задайте пути. Для каждого следующего сеанса повторите этот блок, чтобы все команды использовали одну базу, конфигурацию и тома:

```bash
export FUEL_REPO=/opt/fuel/repo
export FUEL_DEPLOY_DIR=/opt/fuel
export FUEL_ENV_FILE="$FUEL_DEPLOY_DIR/.env"
export BACKUP_DIR="$FUEL_DEPLOY_DIR/backups"
export COMPOSE_PROJECT_NAME=fuel-prod
fuel_compose() {
  docker compose --project-directory "$FUEL_REPO/deploy" \
    --env-file "$FUEL_ENV_FILE" -f "$FUEL_REPO/deploy/docker-compose.prod.yml" "$@"
}
```

Для новой установки подготовьте приватный файл:

```bash
umask 077
test -e "$FUEL_ENV_FILE" || install -m 600 "$FUEL_REPO/deploy/env.example" "$FUEL_ENV_FILE"
```

Заполните пустые `POSTGRES_PASSWORD` и `AUTH_SECRET` двумя независимыми случайными значениями, например по 32 случайных байта в hex из менеджера паролей. Hex-пароль подходит для строки подключения PostgreSQL без дополнительного URL-кодирования. Для `POSTGRES_USER` и `POSTGRES_DB` используйте простые имена из латинских букв в нижнем регистре, цифр и подчёркивания. Эти параметры определяют начальное содержимое нового тома. На существующем томе одно редактирование env-файла не меняет учётные данные PostgreSQL.

Сохраните `HTTP_BIND=127.0.0.1`, `HTTP_PORT=8080`, `HTTPS_PORT=8443`, `FUEL_DOMAIN=localhost`, `AUTH_URL=http://127.0.0.1:8080` и `NGINX_TEMPLATE=./nginx.http.conf`. Этот шаблон начинает работу без сертификата. Порт 8443 зарезервирован для последующего HTTPS.

```bash
fuel_compose config --quiet
fuel_compose up -d --build
fuel_compose ps -a
curl --fail --silent --show-error http://127.0.0.1:8080/api/v1/health
curl --fail --silent --show-error http://127.0.0.1:8080/api/ready
```

Для `migrate` ожидается `Exited (0)`. При ошибке миграции проверьте `fuel_compose logs migrate` на хосте и исправьте причину до запуска новой версии. Liveness подтверждает ответ процесса, readiness проверяет соединение с PostgreSQL. Сиды, пользовательские данные и AI-ключ для этой проверки не нужны.

## Переход на публичный HTTPS

Это отдельная операция владельца хоста. До её начала нужен контролируемый домен, DNS-записи которого указывают на этот сервер. Указанные DNS-адреса должны позволять центру сертификации достичь TCP 80. Для приложения с TLS нужен также TCP 443.

1. В `$FUEL_ENV_FILE` задайте `FUEL_DOMAIN` (ваш домен), `AUTH_URL=https://<ваш-домен>`, `HTTP_BIND=0.0.0.0`, `HTTP_PORT=80`, `HTTPS_PORT=443`. Установите `NGINX_TEMPLATE=./nginx.acme.conf` до открытия публичных портов. Этот шаблон отдаёт только файлы проверки ACME и отвечает 404 на запросы к приложению. Примените конфигурацию и дождитесь готовности контейнеров.
2. Укажите те же домен и контакт оператора в командах Certbot. Значение `--cert-name` должно совпасть с `FUEL_DOMAIN`, поскольку nginx ищет сертификат в каталоге с этим именем.

```bash
fuel_compose up -d
read -r -p 'Домен Fuel: ' fuel_domain
read -r -p 'Контакт для сертификата: ' acme_email
fuel_compose --profile certbot run --rm certbot certonly \
  --webroot -w /var/www/certbot --cert-name "$fuel_domain" -d "$fuel_domain" \
  --email "$acme_email" --agree-tos --no-eff-email
```

3. После успешной выдачи сертификата установите `NGINX_TEMPLATE=./nginx.conf` и пересоздайте nginx. При запросе по HTTP он переведёт браузер на HTTPS, за исключением пути ACME.

```bash
fuel_compose up -d --force-recreate nginx
fuel_compose exec -T nginx nginx -t
curl --fail --silent --show-error "https://$fuel_domain/api/ready"
```

Для проверки продления используйте `fuel_compose --profile certbot run --rm certbot renew --dry-run`. При реальном продлении nginx должен перечитать сертификаты:

```bash
fuel_compose --profile certbot run --rm certbot renew &&
  fuel_compose exec -T nginx nginx -s reload
```

## AI, запросы и прокси

Провайдер выбирается по серверным ключам: сначала Polza, затем Anthropic. Для личной установки можно оставить оба ключа пустыми. В шаблоне настройки AI — 24 кадра на пользователя и 96 на всю установку за сутки UTC, два одновременных распознавания. Каждое отправленное изображение резервирует отдельный вызов, видео может израсходовать три. Квоты хранятся в PostgreSQL. Сервер и nginx ограничивают размер всего тела запроса 16 МиБ, отдельное изображение — 8 МиБ.

Счётчики частоты входа хранятся в процессе web. Compose разрешает web доверять адресу клиента от nginx, который переписывает `X-Real-IP`. При добавлении внешнего прокси проверьте, какой адрес реально видит nginx. Подключения к web должны идти через доверенный прокси.

## Копия и проверка восстановления

Следующие команды используют ту же оболочку и пути, что и первый запуск. На действующей базе сделайте копию **перед** обновлением или обработкой истории:

```bash
umask 077
bash "$FUEL_REPO/deploy/backup.sh"
```

Скрипт записывает архив `pg_dump` в custom format, проверяет его оглавление через `pg_restore --list` и сообщает окончательный путь. Срок хранения настраивается переменной `RETENTION_DAYS` (по умолчанию 14 дней). Перенесите нужные копии в отдельное приватное хранилище. Такой dump содержит базу Fuel. Настройки сервера, секреты и сертификаты хранятся отдельно.

Укажите точный путь из сообщения backup. Restore создаёт **новую** базу `fuel_restore_*` в том же PostgreSQL. Для проверки без влияния на ресурсы рабочей машины можно использовать другой хост с собственными настройками. При совпадении имени с существующей базой команда прервётся.

```bash
read -r -p 'Полный путь к архиву .dump: ' archive
restore_db="fuel_restore_$(date -u +%Y%m%d_%H%M%S)"
bash "$FUEL_REPO/deploy/restore.sh" "$archive" "$restore_db"
```

Сценарий проверяет чтение таблицы пользователей. Дополнительно сравните количество записей дневника и историю применённых миграций с ожидаемыми на момент копирования. Для своих `POSTGRES_USER` / `POSTGRES_DB` используйте настройки соответствующего контейнера. Выводите только агрегаты.

```bash
fuel_compose exec -T postgres sh -c \
  'exec psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1"' sh "$restore_db" <<'SQL'
SELECT count(*) AS diary_rows FROM "FoodLog";
SELECT count(*) AS completed_migrations FROM "_prisma_migrations" WHERE finished_at IS NOT NULL;
SQL
```

## Обновление версии

1. Сделайте резервную копию и убедитесь, что она восстанавливается в отдельную базу.
2. Переключите checkout на проверенную версию. Соберите обе стадии командой `fuel_compose build migrate web`. Сохраните сведения о предыдущей версии и резервную копию.
3. На время изменения схемы остановите обслуживание командой `fuel_compose stop nginx web`, затем выполните `fuel_compose up -d`. Проверьте код завершения задачи миграции, readiness, вход и чтение дневника.
4. Для записей до появления `dayKey` сначала испытайте явное заполнение календарных ключей на восстановленной копии. [Порядок переноса календарных дней](../docs/calendar-migration.md)

При неудачной миграции сохраните вывод и состояние БД для разбора. Возможность вернуть предыдущий образ зависит от совместимости схемы. Проверка восстановления выше создаёт отдельную базу и сама не переключает трафик.
