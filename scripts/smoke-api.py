"""Smoke-check the v1 API endpoints against a running dev server.

Verifies that unauthenticated calls are rejected, that AI photo estimation
reports a clean 503 when ANTHROPIC_API_KEY is absent, and that confirming an
unknown estimate is a 404 (IDOR-safe).

Usage: py -3 scripts/smoke-api.py [base-url]
"""
import json
import sys
import urllib.error
import urllib.request

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3001"

# Smallest valid 1x1 PNG.
PNG = bytes.fromhex(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4"
    "890000000d4944415478da63f8cf0000040101f9a3f5b70000000049454e44ae426082"
)


def call(path, method="GET", token=None, body=None, content_type="application/json"):
    req = urllib.request.Request(BASE + path, method=method)
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        req.add_header("Content-Type", content_type)
    req.data = data
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.status, json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as err:
        payload = err.read() or b"{}"
        try:
            return err.code, json.loads(payload)
        except json.JSONDecodeError:
            return err.code, {"raw": payload.decode(errors="replace")}


def multipart(path, token, field="image", filename="meal.png"):
    boundary = "----fuelboundary"
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="{field}"; filename="{filename}"\r\n'
        "Content-Type: image/png\r\n\r\n"
    ).encode() + PNG + f"\r\n--{boundary}--\r\n".encode()

    req = urllib.request.Request(BASE + path, method="POST", data=body)
    req.add_header("Content-Type", f"multipart/form-data; boundary={boundary}")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.status, json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as err:
        payload = err.read() or b"{}"
        try:
            return err.code, json.loads(payload)
        except json.JSONDecodeError:
            return err.code, {"raw": payload.decode(errors="replace")}


def main():
    checks = []

    status, _ = call("/api/v1/health")
    checks.append(("health", status == 200, status))

    status, body = call(
        "/api/v1/auth/login",
        method="POST",
        body={"email": "demo@fuel.local", "password": "demo12345"},
    )
    token = (body.get("data") or {}).get("token")
    checks.append(("login", status == 200 and bool(token), status))

    status, _ = call("/api/v1/auth/me", token=token)
    checks.append(("me", status == 200, status))

    status, _ = call("/api/v1/auth/me")
    checks.append(("me requires token", status == 401, status))

    status, body = call("/api/v1/goals", token=token)
    checks.append(("goals", status == 200 and body.get("ok") is True, status))

    status, _ = multipart("/api/v1/ai/estimate", token)
    configured = status != 503
    checks.append(("ai estimate graceful (503 without key)", status in (200, 503), status))

    status, body = call(
        "/api/v1/ai/confirm",
        method="POST",
        token=token,
        body={"estimateId": "nope", "items": [{"name": "Rice", "grams": 100}]},
    )
    checks.append(("confirm rejects foreign estimate", status == 404, status))

    status, _ = call("/api/v1/days/2026-11-23", token=token)
    checks.append(("day summary", status == 200, status))

    status, body = call("/api/v1/custom-foods", token=token)
    checks.append(("custom foods list", status == 200 and body.get("ok") is True, status))

    status, _ = call("/api/v1/foods/does-not-exist/share", token=token)
    checks.append(("share QR is IDOR-safe (404)", status == 404, status))

    # Full write cycle: create a log, see it in the day, delete it.
    today = "2026-11-23"
    status, body = call(
        "/api/v1/food-logs",
        method="POST",
        token=token,
        body={
            "date": today,
            "mealType": "SNACK",
            "name": "Smoke test item",
            "calories": 123,
            "protein": 4,
            "carbs": 5,
            "fat": 6,
        },
    )
    log_id = (body.get("data") or {}).get("id")
    checks.append(("create food log", status == 200 and bool(log_id), status))

    status, body = call(f"/api/v1/days/{today}", token=token)
    names = [entry.get("name") for entry in (body.get("data") or {}).get("logs", [])]
    checks.append(("created log appears in day", "Smoke test item" in names, status))

    if log_id:
        status, _ = call(f"/api/v1/food-logs/{log_id}", method="DELETE", token=token)
        checks.append(("delete food log", status == 200, status))

        status, body = call(f"/api/v1/days/{today}", token=token)
        names = [entry.get("name") for entry in (body.get("data") or {}).get("logs", [])]
        checks.append(("deleted log gone from day", "Smoke test item" not in names, status))

    width = max(len(name) for name, _, _ in checks)
    ok = True
    for name, passed, status in checks:
        print(f"{name.ljust(width)}  {'PASS' if passed else 'FAIL'}  (HTTP {status})")
        ok = ok and passed

    print("AI configured:", configured)
    print("RESULT:", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
