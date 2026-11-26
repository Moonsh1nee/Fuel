import { test as setup, expect } from '@playwright/test';

setup('sign in once with the disposable browser-test identity', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('browser@integration.invalid');
  await page.getByLabel('Пароль', { exact: true }).fill(process.env.FUEL_E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.context().storageState({ path: '.tmp/e2e-auth-state.json' });
});
