import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const container = process.env.FUEL_DB_CONTAINER ?? 'fuel-postgres-1';
if (!/^[a-zA-Z0-9_.-]+$/.test(container)) throw new Error('Invalid container name');
const folder = resolve(process.env.FUEL_BACKUP_DIR ?? '.tmp/backups');
mkdirSync(folder, { recursive: true });
const name = `fuel-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`;
const temporary = `/tmp/${name}`;
const output = resolve(folder, name);
const docker = args => execFileSync('docker', args, { stdio: ['ignore', 'pipe', 'pipe'] });
try {
  docker(['exec', container, 'pg_dump', '-U', 'fuel', '-d', 'fuel', '--format=custom', '--file', temporary]);
  docker(['exec', container, 'pg_restore', '--list', temporary]);
  docker(['cp', `${container}:${temporary}`, output]);
  if (!statSync(output).size) throw new Error('Backup is empty');
  console.log(JSON.stringify({ result: 'PASS', file: output, bytes: statSync(output).size }));
} finally {
  // Only the exact temporary dump created by this invocation is removed.
  docker(['exec', container, 'rm', '-f', temporary]);
}
