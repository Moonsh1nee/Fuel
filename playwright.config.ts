import { defineConfig, devices } from '@playwright/test';
import { randomBytes } from 'node:crypto';

process.env.FUEL_E2E_PASSWORD ??= randomBytes(24).toString('base64url');
export default defineConfig({
  testDir: './tests/e2e',
  globalTeardown: './tests/e2e/global-teardown.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: { baseURL: 'http://127.0.0.1:3108', trace: 'off', screenshot: 'only-on-failure' },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    { name: 'desktop', testMatch: /daily-flow\.spec\.ts/, dependencies: ['setup'], use: { ...devices['Desktop Chrome'], storageState: '.tmp/e2e-auth-state.json', viewport: { width: 1440, height: 900 } } },
    { name: 'phone', testMatch: /daily-flow\.spec\.ts/, dependencies: ['setup'], use: { ...devices['Desktop Chrome'], storageState: '.tmp/e2e-auth-state.json', viewport: { width: 390, height: 844 } } },
  ],
  webServer: { command: 'node scripts/e2e-server.mjs', url: 'http://127.0.0.1:3108/api/ready', reuseExistingServer: false, timeout: 120_000 },
});
