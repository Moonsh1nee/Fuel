import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const web = resolve(root, 'apps/web');
const require = createRequire(resolve(web, 'package.json'));
const container = `fuel-e2e-${process.pid}-${Date.now()}`;
let child, client, stopping = false, created = false;
const docker = args => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  if (child) child.kill();
  if (client) await client.$disconnect();
  if (created) try { docker(['stop', container]); } catch { /* already stopped */ }
  process.exit(code);
}
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());
try {
  if (!process.env.FUEL_E2E_PASSWORD) throw Error('Playwright must provide an ephemeral test credential');
  docker(['run', '--detach', '--rm', '--name', container, '--env', 'POSTGRES_USER=fuel', '--env', 'POSTGRES_DB=fuel_test', '--env', 'POSTGRES_HOST_AUTH_METHOD=trust', '--publish', '127.0.0.1::5432', 'postgres:16-alpine']);
  created = true;
  mkdirSync(resolve(root, '.tmp'), { recursive: true });
  writeFileSync(resolve(root, '.tmp/e2e-database.json'), JSON.stringify({ container }));
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    try { ready = docker(['exec', container, 'pg_isready', '-U', 'fuel', '-d', 'fuel_test']).includes('accepting connections'); } catch { /* startup */ }
    if (ready) break;
    await sleep(500);
  }
  if (!ready) throw Error('Isolated browser test database unavailable');
  const mapped = docker(['port', container, '5432/tcp']).trim().match(/:(\d+)$/)?.[1];
  if (!mapped) throw Error('Isolated database has no mapped port');
  const env = { ...process.env, DATABASE_URL: `postgresql://fuel@127.0.0.1:${mapped}/fuel_test`, AUTH_SECRET: randomBytes(32).toString('hex'), AUTH_URL: 'http://127.0.0.1:3108', AUTH_TRUST_HOST: 'true', PORT: '3108', HOSTNAME: '127.0.0.1', POLZA_API_KEY: '', ANTHROPIC_API_KEY: '', FUEL_LEGACY_TIME_ZONE: 'Europe/Volgograd' };
  const args = ['--filter', '@fuel/web', 'exec', 'prisma', 'migrate', 'deploy'];
  if (process.platform === 'win32') execFileSync('cmd.exe', ['/d', '/s', '/c', `pnpm.cmd ${args.join(' ')}`], { cwd: root, env, stdio: 'pipe' });
  else execFileSync('pnpm', args, { cwd: root, env, stdio: 'pipe' });
  const { PrismaClient } = require('@prisma/client');
  const { PrismaPg } = require('@prisma/adapter-pg');
  const argon2 = require('argon2');
  client = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
  const user = await client.user.create({ data: { email: 'browser@integration.invalid', name: 'Browser test', passwordHash: await argon2.hash(process.env.FUEL_E2E_PASSWORD) } });
  await client.recipe.create({ data: { userId: user.id, name: 'Проверочный рецепт', mealType: 'LUNCH', servings: 1, instructions: 'Тестовая инструкция', caloriesPerServing: 150 } });
  child = spawn(process.execPath, [resolve(root, 'scripts/start-production.mjs')], { cwd: web, env, stdio: ['ignore', 'pipe', 'pipe'] });
  child.on('exit', code => { void stop(code ?? 1); });
} catch (error) {
  console.error(error instanceof Error ? error.message.split('\n')[0] : 'Browser test setup failed');
  await stop(1);
}
