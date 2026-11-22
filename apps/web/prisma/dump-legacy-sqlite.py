"""Dump the legacy SQLite dev.db into JSON so a tsx script can import it
into Postgres via Prisma. Built-in sqlite3 only - no native builds needed.

Usage (from apps/web):
  py -3 prisma/dump-legacy-sqlite.py <db-path> <out-json>
"""
import json
import sqlite3
import sys
from pathlib import Path


def main() -> None:
    db_path = sys.argv[1] if len(sys.argv) > 1 else "dev.db"
    out_path = sys.argv[2] if len(sys.argv) > 2 else "legacy-dev-db.json"

    con = sqlite3.connect(db_path)
    con.row_factory = sqlite3.Row
    cur = con.cursor()

    tables = [
        row[0]
        for row in cur.execute(
            "SELECT name FROM sqlite_master WHERE type='table' "
            "AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_prisma%'"
        )
    ]

    data = {}
    for table in tables:
        rows = [dict(row) for row in cur.execute(f'SELECT * FROM "{table}"')]
        data[table] = rows

    Path(out_path).write_text(
        json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    summary = ", ".join(f"{t}={len(data[t])}" for t in tables)
    print(f"dumped {len(tables)} tables -> {out_path}")
    print(summary)

    con.close()


if __name__ == "__main__":
    main()
