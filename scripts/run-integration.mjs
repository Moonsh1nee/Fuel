// Owns only a disposable Docker container/database. It never resets the user's database.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const web = resolve(root, 'apps/web');
const require = createRequire(resolve(web, 'package.json'));
const pnpmCli = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const container = `fuel-test-${process.pid}-${Date.now()}`;
const port = Number(process.env.FUEL_TEST_PORT ?? 3107);
const base = `http://127.0.0.1:${port}`;
const checks = [];
let server;
let providerCalls = 0;
let releaseFirst;
let providerEntered;
const entered = new Promise(resolve => { providerEntered = resolve; });
const firstGate = new Promise(resolve => { releaseFirst = resolve; });
const provider = createServer(async (req, res) => {
  for await (const chunk of req) { /* consume request without retaining image data */ }
  providerCalls++;
  if (providerCalls === 1) { providerEntered(); await firstGate; }
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ choices: [{ message: { tool_calls: [{ function: { name: 'record_meal', arguments: JSON.stringify({ items: [{ name: 'рис отварной', estimatedWeightGrams: 100, confidence: 'high', calories: 99999 }] }) } }] } }] }));
});
await new Promise(resolve => provider.listen(0, '127.0.0.1', resolve));
const providerUrl = 'http://127.0.0.1:' + provider.address().port;
const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP7sAAAAASUVORK5CYII=', 'base64');
async function upload(token, frames = 1, bytes = image, field = 'image') {
  const form = new FormData();
  for (let i = 0; i < frames; i++) form.append(field, new Blob([bytes], { type: 'image/png' }), 'fixture.png');
  const response = await fetch(base + '/api/v1/ai/estimate', { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: form, signal: AbortSignal.timeout(30000) });
  return { status: response.status, body: await response.json() };
}
let prisma;
let createdContainer = false;
const run = (command, args, options = {}) => execFileSync(command, args, { cwd: root, encoding: 'utf8', ...options });
const pnpm = (args, env) => {
  // CMD batch launch on Windows is limited to fixed, internal arguments.
  if (process.platform === 'win32') return run('cmd.exe', ['/d', '/s', '/c', [pnpmCli, ...args].join(' ')], { env });
  return run(pnpmCli, args, { env });
};
async function waitUntil(check, name, timeout = 60_000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { if (await check()) return; } catch { /* expected while starting */ }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`${name} did not become ready`);
}
async function call(path, { token, body, method = 'GET' } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const data = await response.json();
  return { status: response.status, body: data };
}
const passed = name => checks.push(name);
try {
  run('docker', ['run', '--detach', '--rm', '--name', container, '--env', 'POSTGRES_USER=fuel', '--env', 'POSTGRES_DB=fuel_test', '--env', 'POSTGRES_HOST_AUTH_METHOD=trust', '--publish', '127.0.0.1::5432', 'postgres:16-alpine']);
  createdContainer = true;
  await waitUntil(() => run('docker', ['exec', container, 'pg_isready', '-U', 'fuel', '-d', 'fuel_test']).includes('accepting connections'), 'test PostgreSQL');
  const mapped = run('docker', ['port', container, '5432/tcp']).trim().match(/:(\d+)$/)?.[1];
  assert.ok(mapped, 'test database port missing');
  const databaseUrl = `postgresql://fuel@127.0.0.1:${mapped}/fuel_test`;
  const env = {
    ...process.env,
    DATABASE_URL: databaseUrl,
    AUTH_SECRET: randomBytes(32).toString('hex'),
    AUTH_URL: base,
    AUTH_TRUST_HOST: 'true',
    PORT: String(port), HOSTNAME: '127.0.0.1',
    POLZA_API_KEY: 'local-integration-fixture', POLZA_BASE_URL: providerUrl, POLZA_MODEL: 'fixture', ANTHROPIC_API_KEY: '',
    AI_MAX_CONCURRENT: '1', AI_USER_DAILY_CALLS: '4', AI_GLOBAL_DAILY_CALLS: '4',
    FUEL_LEGACY_TIME_ZONE: 'Europe/Volgograd',
  };
  pnpm(['--filter', '@fuel/web', 'exec', 'prisma', 'migrate', 'deploy'], env);
  passed('migrations on an empty isolated database');
  const { PrismaClient } = require('@prisma/client');
  const { PrismaPg } = require('@prisma/adapter-pg');
  const argon2 = require('argon2');
  prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const password = randomBytes(24).toString('base64url');
  const passwordHash = await argon2.hash(password);
  const a = await prisma.user.create({ data: { email: 'first@integration.invalid', name: 'First test user', passwordHash } });
  const b = await prisma.user.create({ data: { email: 'second@integration.invalid', name: 'Second test user', passwordHash } });

  server = spawn(process.execPath, [resolve(root, 'scripts/start-production.mjs')], { cwd: web, env, stdio: ['ignore', 'pipe', 'pipe'] });
  // Do not echo server output: errors can contain private request data.
  await waitUntil(async () => (await fetch(base + '/api/ready')).ok, 'production test server');
  assert.equal((await call('/api/v1/health')).status, 200);
  assert.equal((await call('/api/v1/auth/me')).status, 401);
  passed('liveness, readiness and unauthorized access');
  const login = async user => {
    const response = await call('/api/v1/auth/login', { method: 'POST', body: { email: user.email, password } });
    assert.equal(response.status, 200, 'test login rejected');
    assert.ok(response.body.data?.token);
    return response.body.data.token;
  };
  const tokenA = await login(a), tokenB = await login(b);
  assert.equal((await call('/api/v1/auth/me', { token: tokenA })).body.data.id, a.id);
  passed('API identities are distinct');
  const day = new Date().toISOString().slice(0, 10);
  const created = await call('/api/v1/food-logs', { method: 'POST', token: tokenA, body: { date: day, mealType: 'LUNCH', name: 'Integration meal', gramsLogged: 100, calories: 120, protein: 8, carbs: 16, fat: 4 } });
  assert.equal(created.status, 200);
  const logId = created.body.data.id;
  assert.equal((await call(`/api/v1/days/${day}`, { token: tokenA })).body.data.logs.some(x => x.id === logId), true);
  assert.equal((await call(`/api/v1/days/${day}`, { token: tokenB })).body.data.logs.some(x => x.id === logId), false);
  await call(`/api/v1/food-logs/${logId}`, { method: 'DELETE', token: tokenB });
  assert.ok(await prisma.foodLog.findUnique({ where: { id: logId } }));
  passed('diary date and two-user read/delete isolation');
  assert.equal((await call('/api/v1/days/2026-02-30', { token: tokenA })).status, 400);
  passed('invalid calendar day rejected');

  const food = await prisma.customFood.create({ data: { userId: a.id, name: 'Private test food', caloriesPer100g: 150 } });
  assert.equal((await call(`/api/v1/custom-foods/${food.id}`, { token: tokenB })).status, 404);
  assert.equal((await call(`/api/v1/foods/${food.id}/share`, { token: tokenA })).status, 200);
  const recipe = await prisma.recipe.create({ data: { userId: a.id, name: 'Private test recipe', mealType: 'LUNCH', instructions: 'Test only', servings: 1, caloriesPerServing: 150 } });
  assert.equal((await call(`/api/v1/recipes/${recipe.id}`, { token: tokenB })).status, 404);
  assert.equal((await call(`/api/v1/recipes/${recipe.id}`, { token: tokenA })).status, 200);
  passed('food and recipe detail/share ownership');

  const estimate = async () => prisma.aiEstimate.create({ data: { userId: a.id, provider: 'integration-fixture', model: 'no-paid-call', items: { create: [{ name: 'Portion fixture', estimatedWeightGrams: 100, confidence: 'high', status: 'pending', source: 'reference', per100g: { caloriesPer100g: 150, proteinPer100g: 10, carbsPer100g: 20, fatPer100g: 3, alcoholPer100g: null }, resolvedCalories: 150, resolvedProtein: 10, resolvedCarbs: 20, resolvedFat: 3 }] } }, include: { items: true } });
  const first = await estimate();
  const input = { estimateId: first.id, date: day, mealType: 'DINNER', items: [{ id: first.items[0].id, grams: 200 }] };
  assert.equal((await call('/api/v1/ai/confirm', { method: 'POST', token: tokenB, body: input })).status, 404);
  assert.equal((await call('/api/v1/ai/confirm', { method: 'POST', token: tokenA, body: input })).status, 200);
  const portion = await prisma.foodLog.findFirst({ where: { aiItemId: first.items[0].id } });
  assert.equal(portion.calories, 300);
  assert.equal(portion.gramsLogged, 200);
  assert.equal(portion.mealType, 'DINNER');
  assert.equal(portion.dayKey, day);
  await call('/api/v1/ai/confirm', { method: 'POST', token: tokenA, body: input });
  assert.equal(await prisma.foodLog.count({ where: { aiItemId: first.items[0].id } }), 1);
  passed('AI owner, server portion scaling, chosen day/meal and retry idempotency');
  const concurrent = await estimate();
  const concurrentInput = { estimateId: concurrent.id, date: day, mealType: 'SNACK', items: [{ id: concurrent.items[0].id, grams: 50 }] };
  const replies = await Promise.all([call('/api/v1/ai/confirm', { method: 'POST', token: tokenA, body: concurrentInput }), call('/api/v1/ai/confirm', { method: 'POST', token: tokenA, body: concurrentInput })]);
  assert.ok(replies.every(r => r.status === 200), 'concurrent confirmation must return existing success');
  assert.equal(await prisma.foodLog.count({ where: { aiItemId: concurrent.items[0].id } }), 1);
  passed('concurrent confirmation creates one record');
  const untouched = await estimate();
  const invalid = { estimateId: untouched.id, date: day, mealType: 'SNACK', items: [{ id: untouched.items[0].id, grams: 100 }, { id: first.items[0].id, grams: 100 }] };
  assert.notEqual((await call('/api/v1/ai/confirm', { method: 'POST', token: tokenA, body: invalid })).status, 200);
  assert.equal(await prisma.foodLog.count({ where: { aiItemId: untouched.items[0].id } }), 0);
  passed('mixed estimate items are atomic and ownership checked');
  const rollback = await estimate();
  const rejected = await call('/api/v1/ai/confirm', { method: 'POST', token: tokenA, body: { estimateId: rollback.id, date: day, mealType: 'LUNCH', items: [{ id: rollback.items[0].id, grams: 100, manualPer100g: { caloriesPer100g: 1, proteinPer100g: null, carbsPer100g: null, fatPer100g: null } }] } });
  assert.equal(rejected.status, 400);
  assert.equal((await prisma.aiEstimate.findUnique({ where: { id: rollback.id } })).confirmedAt, null);
  assert.equal(await prisma.foodLog.count({ where: { aiItemId: rollback.items[0].id } }), 0);
  passed('failed matched override rolls back the estimate claim');
  assert.equal((await upload(tokenA, 1, Buffer.from('invalid image'))).status, 415);
  assert.equal((await upload(tokenA, 1, Buffer.alloc(8 * 1024 * 1024 + 1))).status, 413);
  assert.equal(providerCalls, 0);
  const pending = upload(tokenA);
  await Promise.race([entered, new Promise((_, reject) => setTimeout(() => reject(new Error('provider not reached')), 10000))]);
  try { assert.equal((await upload(tokenB)).status, 429); }
  finally { releaseFirst(); }
  const recognized = await pending;
  assert.equal(recognized.status, 200);
  assert.equal(recognized.body.data.items[0].source, 'reference');
  assert.notEqual(recognized.body.data.items[0].calories, 99999);
  assert.equal((await upload(tokenA, 3, image, 'frames')).status, 200);
  assert.equal((await upload(tokenB)).status, 429);
  assert.equal(providerCalls, 4);
  assert.equal(await prisma.aiProviderLease.count(), 0);
  assert.equal((await prisma.aiDailyUsage.findFirst({ where: { scope: 'global' } })).calls, 4);
  passed('real multipart photo/video routes, reference nutrients, PG concurrency/quota and lease release using a local provider');
  assert.equal((await call('/api/v1/auth/logout', { method: 'POST', token: tokenA })).status, 200);
  assert.equal((await call('/api/v1/auth/me', { token: tokenA })).status, 401);
  passed('server logout revokes bearer access');
  let limited = false;
  for (let attempt = 0; attempt < 16; attempt++) {
    const result = await call('/api/v1/auth/login', { method: 'POST', body: { email: a.email, password: 'invalid-integration-attempt' } });
    if (result.status === 429) { limited = true; break; }
  }
  assert.ok(limited, 'API login must throttle failed guesses');
  passed('API credential throttling');
  console.log(JSON.stringify({ result: 'PASS', checks, paidCalls: 0, existingDataTouched: false }, null, 2));
} finally {
  releaseFirst();
  provider.closeAllConnections();
  await new Promise(resolve => provider.close(resolve));
  if (prisma) await prisma.$disconnect();
  if (server) { server.kill(); await Promise.race([new Promise(resolve => server.once('exit', resolve)), new Promise(resolve => setTimeout(resolve, 3000))]); }
  if (createdContainer) run('docker', ['stop', container], { stdio: 'ignore' });
}
