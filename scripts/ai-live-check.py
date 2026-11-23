"""Live check of the AI photo pipeline against a running Fuel server.

Sends one real food photo to /api/v1/ai/estimate, prints what the vision model
recognized and how it was resolved to authoritative macros, then (optionally)
confirms the estimate so it lands in the diary. Costs ONE model request.

Usage:
  py -3 scripts/ai-live-check.py <image.jpg> [--confirm]
"""
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

BASE = "http://127.0.0.1:3001"


def post_json(path, payload, token=None):
    req = urllib.request.Request(
        BASE + path,
        method="POST",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
    )
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read())


def post_image(path, image_path, token):
    boundary = "----fuelaicheck"
    data = Path(image_path).read_bytes()
    body = (
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="image"; filename="meal.jpg"\r\n'
        "Content-Type: image/jpeg\r\n\r\n"
    ).encode() + data + f"\r\n--{boundary}--\r\n".encode()

    req = urllib.request.Request(BASE + path, method="POST", data=body)
    req.add_header("Content-Type", f"multipart/form-data; boundary={boundary}")
    req.add_header("Authorization", f"Bearer {token}")

    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            return resp.status, json.loads(resp.read())
    except urllib.error.HTTPError as err:
        payload = err.read() or b"{}"
        try:
            return err.code, json.loads(payload)
        except json.JSONDecodeError:
            return err.code, {"raw": payload.decode(errors="replace")}


def main():
    if len(sys.argv) < 2:
        print("usage: py -3 scripts/ai-live-check.py <image.jpg> [--confirm]")
        return 2

    image_path = sys.argv[1]
    do_confirm = "--confirm" in sys.argv

    login = post_json("/api/v1/auth/login", {"email": "demo@fuel.local", "password": "demo12345"})
    token = login["data"]["token"]

    print(f"→ отправляю {Path(image_path).name} ({Path(image_path).stat().st_size // 1024} KB)")
    status, body = post_image("/api/v1/ai/estimate", image_path, token)

    if status != 200 or not body.get("ok"):
        error = body.get("error")
        print(f"FAIL HTTP {status}: {error}")
        if error == "AI_NOT_CONFIGURED":
            print("  → добавь POLZA_API_KEY в apps/web/.env и перезапусти сервер")
        else:
            print(json.dumps(body, ensure_ascii=False)[:600])
        return 1

    data = body["data"]
    items = data["items"]
    print(f"\n✓ estimate {data['estimateId']}: {len(items)} компонент(ов)\n")
    for item in items:
        macros = (
            f"{item.get('calories', '?')} ккал, Б {item.get('protein', '?')}, "
            f"Ж {item.get('fat', '?')}, У {item.get('carbs', '?')}"
        )
        if item.get("alcohol"):
            macros += f", алк {item['alcohol']}"
        source = {"custom": "своё", "reference": "справочник", "off": "OFF"}.get(
            item.get("source"), "вручную" if item["status"] == "manual" else "?"
        )
        print(f"  • {item['name']:<28} {item['estimatedWeightGrams']:>5} г  "
              f"[{item['status']}/{item['confidence']}/{source}]  {macros}")

    total = sum(item.get("calories") or 0 for item in items)
    print(f"\n  Итого: {total} ккал")

    if do_confirm:
        confirm = {
            "estimateId": data["estimateId"],
            "mealType": "LUNCH",
            "items": [
                {
                    key: value
                    for key, value in {
                        "name": item["name"],
                        "grams": item["estimatedWeightGrams"],
                        "calories": item.get("calories"),
                        "protein": item.get("protein"),
                        "carbs": item.get("carbs"),
                        "fat": item.get("fat"),
                        "alcohol": item.get("alcohol"),
                    }.items()
                    if value is not None
                }
                for item in items
            ],
        }
        result = post_json("/api/v1/ai/confirm", confirm, token)
        created = (result.get("data") or {}).get("created", 0)
        print(f"\n✓ подтверждено, записей в дневнике: {created}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
