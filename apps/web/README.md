# Fuel Web

Next.js 16 приложение: веб-интерфейс **и** REST API `/api/v1`, которое обслуживает
мобильный клиент из `apps/mobile`. Вся доменная логика — здесь и в `packages/shared`.

Полное описание продукта, скриншоты архитектуры и инструкция по запуску — в
[README в корне репозитория](../../README.md).

## Что специфично для веба

| Раздел | Где смотреть |
|---|---|
| Дневник питания | `src/components/nutrition/`, `src/app/(app)/nutrition/` |
| Цели и коридор калорий | `src/lib/services/goal.service.ts`, `GoalsSection.tsx` |
| AI по фото | `src/lib/ai/`, `src/lib/services/ai.service.ts`, `AiPhotoCard.tsx` |
| Составные блюда и коктейли | `CustomFoodBuilder.tsx` + `COCKTAIL_TEMPLATES` в shared |
| Штрихкоды и поиск | `src/lib/food-search.ts`, `@zxing/browser` |
| QR-диплинки | `src/lib/services/share.service.ts` + `ShareQrButton.tsx` |
| REST для мобильного | `src/app/api/v1/**` |

## Архитектура данных

```
src/lib/<domain>-calc.ts      чистые расчёты — вынесены в packages/shared
src/lib/services/<domain>.ts  бизнес-логика с БД (единственная точка мутаций)
src/lib/actions/<domain>.ts   "use server" для веба: auth → validate → service → revalidate
src/app/api/v1/**             REST для мобильного: auth → validate → service
```

Оба транспорта (server actions и REST) вызывают одни и те же сервисы, поэтому
веб и телефон не расходятся в поведении.

## Команды

```bash
pnpm dev          # http://localhost:3001
pnpm lint
pnpm build
pnpm test
```

Из корня монорепо то же самое: `pnpm dev:web`, `pnpm lint`, `pnpm build`, `pnpm test`.
