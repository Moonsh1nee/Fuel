#!/usr/bin/env node
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const web = resolve(root, "apps/web");
const envPath = resolve(web, ".env");
const example = resolve(web, ".env.example");
const demoName = "fuel_reset_demo";
const demoMarker = "Fuel disposable demo owned by pnpm db:reset v1";

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", ...options });
  if (result.error || result.status !== 0) throw new Error("Command failed: " + args.join(" "));
}

function pnpm(args, env) {
  const cli = process.env.npm_execpath;
  if (cli && /\.(?:c?js|mjs)$/i.test(cli)) {
    run(process.execPath, [cli, ...args], { cwd: web, env });
  } else if (process.platform === "win32") {
    // Only fixed script arguments go through cmd. Connection settings stay in env.
    run("cmd.exe", ["/d", "/s", "/c", "pnpm.cmd " + args.join(" ")], { cwd: web, env });
  } else {
    run("pnpm", args, { cwd: web, env });
  }
}

function startPostgres() {
  run("docker", ["compose", "-f", resolve(root, "docker-compose.yml"), "up", "-d", "--wait", "postgres"]);
}

function setupDatabase(url) {
  const env = { ...process.env, DATABASE_URL: url.toString() };
  pnpm(["exec", "prisma", "migrate", "deploy"], env);
  pnpm(["exec", "prisma", "generate"], env);
  pnpm(["run", "db:seed"], env);
}

function localUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Invalid local DATABASE_URL."); }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !["localhost", "127.0.0.1"].includes(url.hostname) ||
      (url.port && url.port !== "5432") || url.pathname !== "/fuel" || url.username !== "fuel" || url.search || url.hash) {
    throw new Error("Bootstrap is for the default local development database. For another database, use a verified backup and pnpm db:push.");
  }
  url.hostname = "127.0.0.1";
  return url;
}

async function resetDemo() {
  // Choose the disposable connection independently of an existing app's env or DATABASE_URL.
  const database = localUrl(parseEnv(readFileSync(example, "utf8")).DATABASE_URL);
  database.pathname = "/postgres";
  const require = createRequire(resolve(web, "package.json"));
  const { Client } = require("pg");
  const admin = new Client({ connectionString: database.toString() });
  try {
    await admin.connect();
    const { rows: [lock] } = await admin.query("SELECT pg_try_advisory_lock(382066704) AS acquired");
    if (!lock.acquired) throw new Error("Another demo reset is already running.");
    const existing = await admin.query(
      "SELECT shobj_description(oid, 'pg_database') AS marker FROM pg_database WHERE datname = $1", [demoName],
    );
    if (existing.rowCount) {
      if (existing.rows[0].marker !== demoMarker) throw new Error("Refusing to reset an unmarked database.");
      // Only the fixed, marked disposable database. Active connections prevent its removal.
      await admin.query("DROP DATABASE fuel_reset_demo");
    }
    await admin.query("CREATE DATABASE fuel_reset_demo");
    const { rows: [comment] } = await admin.query(
      "SELECT format('COMMENT ON DATABASE %I IS %L', $1::text, $2::text) AS statement", [demoName, demoMarker],
    );
    await admin.query(comment.statement);
    database.pathname = "/" + demoName;
    setupDatabase(database);
  } finally {
    await admin.end();
  }
  console.log("Disposable database fuel_reset_demo is ready. The application's connection settings were preserved.");
}

async function main() {
  if (Number(process.versions.node.split(".")[0]) < 24) throw new Error("Use Node.js 24 or newer.");
  const args = process.argv.slice(2);
  if (args[0] === "--reset-demo") {
    if (args.length !== 2 || args[1] !== "--confirm-demo") {
      throw new Error("To replace only the disposable fuel_reset_demo database, run pnpm db:reset --confirm-demo.");
    }
    startPostgres();
    await resetDemo();
    return;
  }
  if (args.length) throw new Error("Unknown bootstrap argument.");
  const template = readFileSync(example, "utf8");
  if (!existsSync(envPath)) {
    writeFileSync(envPath, template.replace(/AUTH_SECRET="[^"]*"/, 'AUTH_SECRET="' + randomBytes(32).toString("hex") + '"'),
      { mode: 0o600, flag: "wx" });
  }
  const url = localUrl(process.env.DATABASE_URL ?? parseEnv(readFileSync(envPath, "utf8")).DATABASE_URL);
  startPostgres();
  setupDatabase(url);
  console.log("Local database and demo data are ready. Run pnpm dev:web.");
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Local setup failed.");
  process.exitCode = 1;
});
