"use client";

import { useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

interface Candidate {
  name: string;
  estimatedWeightGrams: number;
  confidence: "high" | "medium" | "low";
  status: "matched" | "manual";
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  alcohol?: number;
}

interface EstimateResponse {
  ok: boolean;
  data?: { estimateId: string; items: Candidate[] };
  error?: string;
}

export function AiPhotoCard() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [estimateId, setEstimateId] = useState<string | null>(null);
  const [items, setItems] = useState<Candidate[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const form = new FormData();
      form.append("image", file);
      const response = await fetch("/api/v1/ai/estimate", { method: "POST", body: form });
      const body = (await response.json()) as EstimateResponse;
      if (!response.ok || !body.data) {
        setStatus(
          body.error === "AI_NOT_CONFIGURED"
            ? "AI не настроен: добавь POLZA_API_KEY в apps/web/.env и перезапусти сервер"
            : body.error === "UNAUTHORIZED"
              ? "Нужно войти в аккаунт"
              : "Не удалось распознать фото",
        );
        return;
      }
      setEstimateId(body.data.estimateId);
      setItems(body.data.items);
      setStatus(`Распознано компонентов: ${body.data.items.length}. Проверь и подтверди.`);
    } catch {
      setStatus("Ошибка запроса к AI");
    } finally {
      setBusy(false);
    }
  }

  function updateItem(index: number, patch: Partial<Candidate>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  async function confirm() {
    if (!estimateId || items.length === 0) return;
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/v1/ai/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          estimateId,
          mealType: "SNACK",
          items: items.map((item) => ({
            name: item.name,
            grams: item.estimatedWeightGrams,
            calories: item.calories,
            protein: item.protein,
            carbs: item.carbs,
            fat: item.fat,
            alcohol: item.alcohol,
          })),
        }),
      });
      const body = (await response.json()) as { ok: boolean; data?: { created: number }; error?: string };
      if (!response.ok || !body.data) {
        setStatus(body.error ?? "Ошибка сохранения");
        return;
      }
      toast.success(`Добавлено записей: ${body.data.created}`);
      setEstimateId(null);
      setItems([]);
      router.refresh();
    } catch {
      setStatus("Не удалось сохранить");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>AI по фото</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-xs text-muted-foreground">
          Сфотографируй еду — модель распознает компоненты, а калории возьмутся из базы продуктов.
          Оценка приблизительная (±30–50 %), поэтому проверь граммы перед сохранением.
        </p>

        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={onFile}
          disabled={busy}
          className="text-sm"
        />

        {status && <span className="text-sm text-muted-foreground">{status}</span>}

        {items.length > 0 && (
          <div className="flex flex-col gap-2">
            {items.map((item, index) => (
              <div
                key={index}
                className="grid grid-cols-[1fr_5rem_auto_auto] items-end gap-2 rounded-lg border border-border p-2"
              >
                <div className="flex flex-col gap-1">
                  <Label className="text-xs">Компонент</Label>
                  <Input
                    value={item.name}
                    onChange={(e) => updateItem(index, { name: e.target.value })}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label className="text-xs">Граммы</Label>
                  <Input
                    type="number"
                    value={item.estimatedWeightGrams}
                    onChange={(e) =>
                      updateItem(index, { estimatedWeightGrams: Number(e.target.value) || 0 })
                    }
                  />
                </div>
                <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                  <span>{item.calories ?? "?"} ккал</span>
                  <span>
                    {item.status === "manual" ? "вручную" : "матч"} · {item.confidence}
                  </span>
                </div>
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => removeItem(index)}>
                  ✕
                </Button>
              </div>
            ))}
            <Button type="button" onClick={confirm} disabled={busy}>
              Подтвердить и записать
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
