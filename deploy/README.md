# Деплой Fuel на VPS

Один хост, Docker Compose: Postgres 16 + Redis 7 + web (Next.js standalone) + nginx с TLS.

## 1. Подготовка сервера

```bash
# Ubuntu 24.04, пользователь с sudo
sudo apt update && sudo apt install -y docker.io docker-compose-v2 git ufw

sudo mkdir -p /opt/fuel && sudo chown "$USER" /opt/fuel
git clone <repo-url> /opt/fuel/repo
```

Файрвол: наружу только 80/443 и SSH.

```bash
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
```

## 2. Переменные окружения

```bash
cd /opt/fuel
cp repo/deploy/.env.prod.example .env
# обязательно заменить POSTGRES_PASSWORD, AUTH_SECRET, AUTH_URL
openssl rand -base64 32   # для AUTH_SECRET
```

## 3. Первый запуск и TLS

```bash
cd /opt/fuel
docker compose -f repo/deploy/docker-compose.prod.yml --env-file .env up -d postgres nginx

# Выпуск сертификата (nginx уже слушает 80-й порт)
docker compose -f repo/deploy/docker-compose.prod.yml --profile certbot run --rm certbot \
  certonly --webroot -w /var/www/certbot -d fuel.example.com \
  --email you@example.com --agree-tos --no-eff-email

# Поднять приложение
docker compose -f repo/deploy/docker-compose.prod.yml --env-file .env up -d
```

> Сертификат смонтирован в nginx как `:ro`. После продления (`certbot renew`)
> выполни `docker compose ... restart nginx`.

## 4. Миграции и сиды

Миграции применяются автоматически командой в `web` (idempotent
`prisma migrate deploy`). Сиды — вручную, один раз:

```bash
docker compose -f repo/deploy/docker-compose.prod.yml exec web \
  node apps/web/node_modules/prisma/build/index.js db seed --schema apps/web/prisma/schema.prisma
```

Если команда недоступна в standalone-образе (в нём нет dev-зависимостей),
запусти сиды из отдельного контейнера на builder-стадии либо перенеси
`prisma db seed` в CI-шаг до сборки. Демо-данные в проде обычно не нужны.

## 5. Резервные копии

```bash
chmod +x /opt/fuel/repo/deploy/backup.sh
crontab -e
# 0 3 * * * COMPOSE_FILE=/opt/fuel/repo/deploy/docker-compose.prod.yml /opt/fuel/repo/deploy/backup.sh >> /var/log/fuel-backup.log 2>&1
```

Проверка восстановления (на тестовой базе, не на проде):

```bash
gunzip -c /opt/fuel/backups/fuel_YYYY-MM-DD.sql.gz | docker compose exec -T postgres psql -U fuel -d fuel
```

## 6. Обновление

```bash
cd /opt/fuel/repo && git pull
cd /opt/fuel
docker compose -f repo/deploy/docker-compose.prod.yml --env-file .env up -d --build
```

## 7. Мобильный клиент на прод-API

В EAS-профиле задай:

```bash
EAS_BUILD_PROFILE=production eas build --platform android
# EXPO_PUBLIC_API_URL=https://fuel.example.com
```

## Что НЕ проверено в этом репозитории

- Реальный запуск на VPS: файлы `Dockerfile`, `docker-compose.prod.yml`,
  `nginx.conf` написаны и ревьюились, но полный прогон на сервере не
  выполнялся (нет доступа к VPS из среды разработки).
- Выпуск TLS-сертификата и настройка DNS — требуют реального домена.
- Публикация мобильного приложения в Google Play / App Store — вне объёма v1.
