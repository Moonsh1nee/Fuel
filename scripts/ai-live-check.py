"""Compatibility notice for the former demo-account paid AI check."""

if __name__ == "__main__":
    raise SystemExit(
        "For an explicitly authorized paid check, use scripts/check-ai-live.mjs. "
        "Run pnpm smoke for the free, read-only API check."
    )
