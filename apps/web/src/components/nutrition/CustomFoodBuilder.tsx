"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { FoodSearchCombobox } from "@/components/nutrition/FoodSearchCombobox";
import { createCustomFood } from "@/lib/actions/custom-foods";
import { computeCompositeMacros, COCKTAIL_TEMPLATES, type CocktailComponent } from "@fuel/shared";
import { getActionErrorMessage } from "@/lib/action-error";
import type { NormalizedFood } from "@/lib/food-search";

interface ComponentRow {
  key: number;
  food: NormalizedFood | null;
  grams: string;
}

const emptyRow = (key: number): ComponentRow => ({ key, food: null, grams: "" });

/** Turns a cocktail-template component (volume/ABV based) into a per-100g food row. */
function templateToFood(component: CocktailComponent): NormalizedFood {
  const alcoholPer100g =
    component.alcoholPer100g ??
    (component.abvPercent ? Math.round(component.abvPercent * 0.789 * 10) / 10 : null);
  return {
    barcode: null,
    name: component.name,
    caloriesPer100g: component.caloriesPer100g ?? null,
    proteinPer100g: component.proteinPer100g ?? null,
    carbsPer100g: component.carbsPer100g ?? null,
    fatPer100g: component.fatPer100g ?? null,
    alcoholPer100g,
  };
}

export function CustomFoodBuilder({ onSaved }: { onSaved: () => void }) {
  const nextKey = useRef(2);
  const [name, setName] = useState("");
  const [rows, setRows] = useState<ComponentRow[]>([emptyRow(0), emptyRow(1)]);
  const [isPending, startTransition] = useTransition();

  const updateRow = (index: number, patch: Partial<ComponentRow>) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const applyTemplate = (templateName: string) => {
    const template = COCKTAIL_TEMPLATES.find((t) => t.name === templateName);
    if (!template) return;
    setName(template.name);
    setRows(template.components.map((c) => ({ key:nextKey.current++,food: templateToFood(c), grams: String(c.volumeMl) })));
  };

  const preview = useMemo(() => {
    const valid = rows
      .filter((row): row is ComponentRow & { food: NormalizedFood } => row.food !== null && Number(row.grams) > 0)
      .map((row) => ({
        grams: Number(row.grams),
        per100g: {
          caloriesPer100g: row.food.caloriesPer100g,
          proteinPer100g: row.food.proteinPer100g,
          carbsPer100g: row.food.carbsPer100g,
          fatPer100g: row.food.fatPer100g,
          alcoholPer100g: row.food.alcoholPer100g ?? null,
        },
      }));
    if (valid.length === 0) return null;
    return computeCompositeMacros(valid);
  }, [rows]);

  const onSubmit = () => {
    const components = rows
      .filter((row) => row.food && Number(row.grams) > 0)
      .map((row) => ({
        name: row.food!.name,
        grams: Number(row.grams),
        caloriesPer100g: row.food!.caloriesPer100g ?? undefined,
        proteinPer100g: row.food!.proteinPer100g ?? undefined,
        carbsPer100g: row.food!.carbsPer100g ?? undefined,
        fatPer100g: row.food!.fatPer100g ?? undefined,
        alcoholPer100g: row.food!.alcoholPer100g ?? undefined,
      }));

    if (!name.trim() || components.length < 2) {
      toast.error("Укажи название и минимум два компонента с граммами");
      return;
    }

    startTransition(async () => {
      try {
        await createCustomFood({ name: name.trim(), components });
        toast.success("Продукт сохранён");
        setName("");
        setRows([emptyRow(0), emptyRow(1)]);
        onSaved();
      } catch (err) {
        toast.error(getActionErrorMessage(err, "Не удалось сохранить продукт"));
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Собрать свой продукт</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="CustomFoodBuilder-name">Название</Label>
          <Input id="CustomFoodBuilder-name" name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Кофе с молоком (мой рецепт)"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {COCKTAIL_TEMPLATES.filter((t) => t.components.length >= 2).map((t) => (
            <Button
              key={t.name}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => applyTemplate(t.name)}
            >
              Шаблон: {t.name}
            </Button>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          {rows.map((row, index) => (
            <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 rounded-lg border p-3 lg:grid-cols-[minmax(0,1fr)_6rem_auto] [&>div:first-child]:col-span-full lg:[&>div:first-child]:col-span-1">
              <div className="flex flex-col gap-1">
                <FoodSearchCombobox label={"Поиск ингредиента " + (index + 1)} onSelect={(food) => updateRow(index, { food })} />
                {row.food && (
                  <span className="text-xs text-muted-foreground">Выбрано: {row.food.name}</span>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor={"CustomFoodBuilder-grams-" + index} className="text-xs">Граммы</Label>
                <Input id={"CustomFoodBuilder-grams-" + index} name="grams"
                  type="number"
                  value={row.grams}
                  onChange={(e) => updateRow(index, { grams: e.target.value })}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={"Удалить ингредиент " + (index + 1)}
                onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
                disabled={rows.length === 2}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => {const row=emptyRow(nextKey.current++);setRows(prev=>[...prev,row]);}}
          >
            <Plus className="h-3.5 w-3.5" /> Компонент
          </Button>
        </div>

        {preview && (
          <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
            Итого на 100 г: {preview.per100g.caloriesPer100g ?? "—"} ккал · Б{" "}
            {preview.per100g.proteinPer100g ?? "—"} · У {preview.per100g.carbsPer100g ?? "—"} · Ж{" "}
            {preview.per100g.fatPer100g ?? "—"}
            {preview.per100g.alcoholPer100g ? ` · Алк ${preview.per100g.alcoholPer100g}` : ""}
          </div>
        )}

        <Button type="button" disabled={isPending} onClick={onSubmit}>
          {isPending ? "Сохранение..." : "Сохранить продукт"}
        </Button>
      </CardContent>
    </Card>
  );
}
