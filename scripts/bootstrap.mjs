#!/usr/bin/env node
/**
 * One-shot local setup for Fuel.
 *
 *   1. checks Node / Docker
 *   2. creates apps/web/.env from the example (with a real AUTH_SECRET)
 *   3. starts Postgres + Redis via docker compose
 *   4. waits for Postgres, applies migrations, generates the Prisma client
 *   5. seeds the demo user (idempotent)
 *
 * Run from the repo root:  pnpm setup
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const webDir = join(root, "apps", "web");
const envPath = join(webDir, ".env");
const envExamplePath = join(webDir, ".env.example");

function log(message) {
  console.log(`\n\u001b[36m▸ ${message}\u001b[0m`);
}

function run(command, args = [], options = {}) {
  // A single command string keeps shell:true safe (paths with spaces live in
  // `cwd`, not in the arguments, and no argument here contains spaces).
  const line = [command, ...args].join(" ");
  const result = spawnSync(line, {
    cwd: options.cwd ?? root,
    stdio: options.capture ? "pipe" : "inherit",
    shell: true,
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  if (result.status !== 0 && !options.allowFailure) {
    const detail = options.capture ? `${result.stdout ?? ""}${result.stderr ?? ""}` : "";
    throw new Error(`Command failed: ${line}\n${detail}`);
  }
  return result;
}

function ensureNode() {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 20) {
    throw new Error(`Node 20+ required, found ${process.versions.node}`);
  }
}

function ensureEnvFile() {
  if (existsSync(envPath)) {
    log(".env already exists — keeping it");
    return;
  }
  const secret = randomBytes(32).toString("base64");
  const example = readFileSync(envExamplePath, "utf8");
  writeFileSync(envPath, example.replace(/AUTH_SECRET="[^"]*"/, `AUTH_SECRET="${secret}"`), "utf8");
  log("created apps/web/.env with a generated AUTH_SECRET");
}

function ensureDocker() {
  const version = run("docker", ["--version"], { capture: true, allowFailure: true });
  if (version.status !== 0) {
    throw new Error(
      "Docker не найден. Установи Docker Desktop либо подними PostgreSQL 16 сам\n" +
        "и укажи свой DATABASE_URL в apps/web/.env, затем выполни: pnpm db:push",
    );
  }

  const daemon = run("docker", ["ps"], { capture: true, allowFailure: true });
  if (daemon.status !== 0) {
    throw new Error(
      "Docker установлен, но демон не запущен. Открой Docker Desktop и повтори: pnpm setup\n" +
        "(на Windows Docker Desktop стартует ~30 секунд)",
    );
  }
}

function startDatabase() {
  log("starting Postgres + Redis");
  run("docker", ["compose", "up", "-d", "postgres", "redis"]);
}

function waitForPostgres() {
  log("waiting for Postgres");
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const fresh = run("docker", ["exec", "fuel-postgres-1", "pg_isready", "-U", "fuel"], {
      capture: true,
      allowFailure: true,
    });
    if (fresh.status === 0) {
      console.log("  Postgres ready");
      return;
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500);
  }
  throw new Error("Postgres не поднялся за минуту — посмотри: docker compose logs postgres");
}

function migrateAndSeed() {
  log("applying migrations");
  run("pnpm", ["exec", "prisma", "migrate", "deploy"], { cwd: webDir });

  log("generating Prisma client");
  run("pnpm", ["exec", "prisma", "generate"], { cwd: webDir });

  log("seeding demo data (idempotent)");
  run("pnpm", ["run", "db:seed"], { cwd: webDir, allowFailure: true });
}

function main() {
  ensureNode();
  ensureEnvFile();
  ensureDocker();
  startDatabase();
  waitForPostgres();
  migrateAndSeed();

  console.log(`
\u001b[32mГотово.\u001b[0m

  pnpm dev:web      # http://localhost:3001  (demo@fuel.local / demo12345)
  pnpm dev:mobile   # Expo: приложение для телефона

  AI по фото заработает после добавления ключа в apps/web/.env:
    POLZA_API_KEY="..."   (ключ: https://polza.ai/dashboard)
`);
}

try {
  main();
} catch (error) {
  console.error(`\n\u001b[31mОшибка:\u001b[0m ${error.message}`);
  process.exit(1);
}
