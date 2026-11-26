import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const standalone = resolve(root, 'apps/web/.next/standalone');
const app = resolve(standalone, 'apps/web');
if (!existsSync(resolve(app, 'server.js'))) {
  throw new Error('Production output missing. Run pnpm build first.');
}
mkdirSync(resolve(app, '.next'), { recursive: true });
cpSync(resolve(root, 'apps/web/.next/static'), resolve(app, '.next/static'), { recursive: true });
cpSync(resolve(root, 'apps/web/public'), resolve(app, 'public'), { recursive: true });
// Load local runtime settings without printing credentials or baking them into output.
if (existsSync(resolve(root, 'apps/web/.env'))) process.loadEnvFile?.(resolve(root, 'apps/web/.env'));
const child = spawn(process.execPath, [resolve(app, 'server.js')], {
  cwd: app,
  stdio: 'inherit',
  env: { ...process.env, HOSTNAME: process.env.HOSTNAME_OVERRIDE ?? '127.0.0.1', PORT: process.env.PORT ?? '3001' },
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', code => { process.exitCode = code ?? 1; });
