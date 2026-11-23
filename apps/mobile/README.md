# Fuel Mobile (Expo)

Мобильный клиент Fuel на Expo Router + TanStack Query. Тонкий клиент поверх REST `/api/v1` веб-приложения — вся бизнес-логика и расчёты живут на сервере и в `@fuel/shared`.

## Экраны

| Экран | Что делает |
|---|---|
| Вход | `POST /api/v1/auth/login` → bearer-токен в `expo-secure-store` |
| День | Роллап дня против коридора калорий, список приёмов пищи, удаление записи |
| Добавить | Поиск в Open Food Facts, сканер штрихкодов (`expo-camera`), ручной ввод, пересчёт БЖУ по граммам через `@fuel/shared` |
| AI | Фото из камеры/галереи → `POST /api/v1/ai/estimate` → правка граммов → `/ai/confirm` |
| Цели | Профиль (пол, рост, активность, цель) → коридор BMR/TDEE, журнал веса |

## Запуск

```bash
# из корня монорепо
pnpm install
cd apps/mobile
cp .env.example .env      # EXPO_PUBLIC_API_URL
pnpm start                # Expo Go / dev build
```

Для реального телефона укажи в `EXPO_PUBLIC_API_URL` LAN-адрес машины
(`http://192.168.x.x:3001`), а не `localhost`: телефон не видит localhost
компьютера. Веб-приложение должно быть запущено (`pnpm dev:web`).

## Проверки

```bash
pnpm --filter @fuel/mobile typecheck   # tsc --noEmit
pnpm exec expo export --platform android --output-dir dist-check   # проверка Metro-бандла
```

`dist-check` — временный артефакт, в git не попадает.

## Ограничения v1

- Дистрибуция — Expo Go / EAS dev-build. Публикация в App Store и Google Play
  (аккаунт-удаление, privacy policy, Sign in with Apple) вне текущего объёма.
- Вход только email+пароль: OAuth-провайдер веба (GetGrip) в мобильном клиенте
  не подключён.
