// Read-only by default. Never calls a paid provider or creates diary records.
import assert from 'node:assert/strict';

const base = process.env.FUEL_BASE_URL ?? 'http://127.0.0.1:3001';
const checks = [];
async function check(name, path, expected) {
  const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(10_000) });
  assert.equal(response.status, expected, `${name}: HTTP ${response.status}`);
  checks.push(name);
}
await check('liveness', '/api/v1/health', 200);
await check('database readiness', '/api/ready', 200);
await check('identity requires authentication', '/api/v1/auth/me', 401);
await check('diary requires authentication', '/api/v1/days/2026-01-01', 401);
await check('profile requires authentication', '/api/v1/profile', 401);
console.log(JSON.stringify({ result: 'PASS', checks, paidCalls: 0, dataWrites: 0 }));
