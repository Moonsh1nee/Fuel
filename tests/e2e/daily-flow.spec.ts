import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => { await page.goto('/dashboard'); });

test('key workspaces stay inside a 320px viewport', async ({ page }) => {
  test.setTimeout(90000);
  for (const width of [320, 390, 768, 1440]) for (const colorScheme of ['light', 'dark'] as const) {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ colorScheme });
  for (const path of ['/dashboard', '/nutrition', '/recipes', '/menu', '/workouts', '/settings']) {
    await page.goto(path);
    await expect(page.locator('main')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('main')).not.toContainText(/Загружаем|Загружаются/);
    await expect(page.locator('main')).not.toContainText(/Не удалось загрузить|Дневник не загрузился/);
    const size = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    expect(size.scroll, `horizontal overflow on ${path} at ${width}px/${colorScheme}`).toBeLessThanOrEqual(size.client);
    if (test.info().project.name === 'desktop') await page.screenshot({path: `.tmp/ui-review/${path.slice(1)}-${width}-${colorScheme}.png`, fullPage:true});
  }
  }
});

test('daily actions and recipe library lead their workspaces', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: /Добавить еду/ }).or(page.getByRole('button', { name: /Добавить еду/ })).first()).toBeVisible();
  await page.goto('/recipes');
  await expect(page.getByText('Проверочный рецепт', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Новый рецепт|Добавить рецепт|Создать рецепт/ }).first()).toBeVisible();
});

test('historical diary never calls yesterday today', async ({ page }) => {
  await page.goto('/nutrition');
  await page.getByRole('button', { name: 'Предыдущий день', exact: true }).click();
  await expect(page.locator('main')).not.toContainText('Сегодня,');
});

test('AI portion is recalculated without paid calls or database writes', async ({ page }) => {
  await page.route('**/api/v1/ai/estimate', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { estimateId: 'browser-fixture', items: [{ id: 'candidate-fixture', name: 'Тестовая порция', estimatedWeightGrams: 100, confidence: 'medium', status: 'matched', source: 'reference', per100g: { caloriesPer100g: 150, proteinPer100g: 10, carbsPer100g: 20, fatPer100g: 3, alcoholPer100g: null }, calories: 150, protein: 10, carbs: 20, fat: 3 }] } }) }));
  await page.goto('/nutrition');
  await page.getByRole('button', { name: 'Добавить еду', exact: true }).click();
  const photo = page.getByRole('button', { name: /фото|AI/i }).or(page.getByRole('tab', { name: /фото|AI/i })).first();
  await photo.click();
  await page.locator('input[type=file]').setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP7sAAAAASUVORK5CYII=', 'base64') });
  await expect(page.getByText('Тестовая порция', { exact: true }).first()).toBeVisible();
  await page.getByLabel('Вес, г', { exact: true }).fill('200');
  await expect(page.locator('main')).toContainText('300');
  await expect(page.locator('main')).not.toContainText('150 ккал');
});

test('password change revokes both an old browser session and API token', async ({ page, request }) => {
  const suffix = `${Date.now()}-${test.info().project.name}`;
  const email = `password-${suffix}@integration.invalid`;
  const oldPassword = process.env.FUEL_E2E_PASSWORD!;
  const newPassword = oldPassword + '-changed';
  const created = await request.post('/api/register', { data: { email, name: 'Password test', password: oldPassword } });
  expect(created.status()).toBe(201);
  const apiLogin = await request.post('/api/v1/auth/login', { data: { email, password: oldPassword } });
  expect(apiLogin.status()).toBe(200);
  const token = (await apiLogin.json()).data.token;
  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(oldPassword);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/settings');
  await page.getByLabel('Текущий пароль', { exact: true }).fill(oldPassword);
  await page.getByLabel('Новый пароль', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'Изменить пароль', exact: true }).click();
  await expect(page.getByText('Пароль изменён', { exact: true })).toBeVisible();
  const revoked = await request.get('/api/v1/auth/me', { headers: { authorization: `Bearer ${token}` } });
  expect(revoked.status()).toBe(401);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/login/);
  expect((await request.post('/api/v1/auth/login', { data: { email, password: oldPassword } })).status()).toBe(401);
  expect((await request.post('/api/v1/auth/login', { data: { email, password: newPassword } })).status()).toBe(200);
});

test('manual diary preserves zero and unknown values through edit and undo', async ({ page }) => {
  await page.setViewportSize({width:320,height:900});
  await page.goto('/nutrition?add=1');
  await page.getByRole('button',{name:'Ввести вручную',exact:true}).click();
  const name='Вода проверка '+test.info().project.name;
  await page.getByLabel('Название продукта',{exact:true}).fill(name);
  await page.getByLabel('Ккал',{exact:true}).fill('0');
  await page.getByRole('button',{name:'Добавить в дневник',exact:true}).click();
  const row=page.getByRole('listitem').filter({hasText:name});
  await expect(row).toContainText('0 ккал · Б —');
  await page.getByRole('button',{name:'Изменить '+name,exact:true}).click();
  await page.locator('#edit-grams').fill('200');
  await page.getByRole('button',{name:'Сохранить изменения',exact:true}).click();
  await expect(row).toContainText('200 г');
  await expect(row).toContainText('0 ккал · Б —');
  await page.getByRole('button',{name:'Удалить '+name,exact:true}).click();
  await expect(row).toHaveCount(0);
  await page.getByRole('button',{name:'Отменить удаление',exact:true}).click();
  await expect(row).toContainText('200 г');
  const width=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
  expect(width.scroll).toBeLessThanOrEqual(width.client);
});
