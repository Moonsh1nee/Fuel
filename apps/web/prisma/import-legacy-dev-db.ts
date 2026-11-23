import "dotenv/config";
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// One-off migration script: loads the JSON dump produced by
// prisma/dump-legacy-sqlite.py (the old SQLite dev.db) into PostgreSQL.
// Original cuid ids are preserved, so foreign keys stay valid without any
// remapping. Safe to run on an empty database; not idempotent (rerun after
// `prisma migrate reset` if needed).
//
// Usage (from apps/web):
//   py -3 prisma/dump-legacy-sqlite.py ../../dev.db ../../legacy-dev-db.json
//   pnpm exec tsx prisma/import-legacy-dev-db.ts ../../legacy-dev-db.json

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

type Row = Record<string, unknown>;

const DATE_FIELDS = new Set(["date", "createdAt", "updatedAt", "emailVerified", "achievedAt", "expires"]);
const BOOL_FIELDS = new Set(["isSystem", "isArchived", "isActive", "checked"]);

function mapRow(row: Row): Row {
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) {
    if (value === null || value === undefined) {
      out[key] = null;
    } else if (DATE_FIELDS.has(key)) {
      out[key] = new Date(value as string);
    } else if (BOOL_FIELDS.has(key)) {
      out[key] = Boolean(value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

// Parents before children, so FK constraints hold.
const ORDER = [
  "User",
  "ExerciseTemplate",
  "WorkoutLog",
  "ExerciseLog",
  "Recipe",
  "RecipeIngredient",
  "FoodLog",
  "MenuEntry",
  "ShoppingListCheck",
];

async function main() {
  const [, , filePath] = process.argv;
  if (!filePath) {
    console.error("Usage: pnpm exec tsx prisma/import-legacy-dev-db.ts <dump.json>");
    process.exit(1);
  }

  const data = JSON.parse(readFileSync(filePath, "utf-8")) as Record<string, Row[]>;

  for (const model of ORDER) {
    const rows = data[model] ?? [];
    if (rows.length === 0) continue;

    const delegateName = model.charAt(0).toLowerCase() + model.slice(1);
    const mapped = rows.map(mapRow);
    // Dynamic model access. Prisma has no public dynamic-delegate type, so
    // narrow through `unknown` to a minimal structural interface rather than
    // using `any` (keeps the linter and build typecheck clean).
    type CreateManyDelegate = { createMany: (args: { data: Row[] }) => Promise<unknown> };
    const delegates = prisma as unknown as Record<string, CreateManyDelegate>;
    await delegates[delegateName].createMany({ data: mapped });
    console.log(`${model}: imported ${rows.length}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
