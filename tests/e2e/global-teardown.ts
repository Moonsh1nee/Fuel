// Windows may terminate the webServer process tree without delivering SIGTERM.
// The test runner therefore also owns cleanup of the exact provisioned database.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
export default function teardown() {
  const path = resolve('.tmp/e2e-database.json');
  if (!existsSync(path)) return;
  const { container } = JSON.parse(readFileSync(path, 'utf8'));
  if (typeof container !== 'string' || !/^fuel-e2e-\d+-\d+$/.test(container)) throw Error('Invalid test database identity');
  const running = execFileSync('docker', ['ps', '-a', '--filter', `name=^${container}$`, '--format', '{{.Names}}'], { encoding: 'utf8' }).trim();
  if (running === container) execFileSync('docker', ['stop', container], { stdio: 'pipe' });
  unlinkSync(path);
}
