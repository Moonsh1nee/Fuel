"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listCustomFoods } from "@/lib/actions/custom-foods";
import type { NormalizedFood } from "@/lib/food-search";
import type { CustomFoodItem } from "@/components/nutrition/CustomFoodsList";
import { searchReferenceFoods, type ReferenceFood } from "@fuel/shared";

/** Reference staples are plain per-100g sources, shaped like an OFF hit. */
function referenceToFood(food: ReferenceFood): NormalizedFood {
  return {
    barcode: null,
    name: food.name,
    caloriesPer100g: food.caloriesPer100g,
    proteinPer100g: food.proteinPer100g,
    carbsPer100g: food.carbsPer100g,
    fatPer100g: food.fatPer100g,
    alcoholPer100g: food.alcoholPer100g ?? null,
  };
}

function toNormalizedFood(food: CustomFoodItem): NormalizedFood {
  return {
    barcode: null,
    name: food.name,
    caloriesPer100g: food.caloriesPer100g,
    proteinPer100g: food.proteinPer100g,
    carbsPer100g: food.carbsPer100g,
    fatPer100g: food.fatPer100g,
    alcoholPer100g: food.alcoholPer100g ?? null,
  };
}

export function FoodSearchCombobox({ onSelect }: { onSelect: (food: NormalizedFood) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NormalizedFood[]>([]);
  const [customFoods, setCustomFoods] = useState<CustomFoodItem[]>([]);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    listCustomFoods()
      .then(setCustomFoods)
      .catch(() => setCustomFoods([]));
  }, []);

  const matchingCustomFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return customFoods.filter((f) => f.name.toLowerCase().includes(q));
  }, [customFoods, query]);

  // Only suggest staples once the person starts typing: an always-open list
  // pushed the form down and made the screen feel busy.
  const referenceMatches = useMemo(
    () => (query.trim().length >= 2 ? searchReferenceFoods(query, 6) : []),
    [query],
  );

  const search = () => {
    if (!query.trim()) return;
    startTransition(async () => {
      try {
        const res = await fetch(`/api/foods/search?q=${encodeURIComponent(query.trim())}`);
        if (!res.ok) {
          setResults([]);
          return;
        }
        const body = (await res.json()) as { results: NormalizedFood[] };
        setResults(body.results);
      } catch {
        setResults([]);
      }
    });
  };

  const select = (food: NormalizedFood) => {
    onSelect(food);
    setResults([]);
    setQuery("");
  };

  // Not every ingredient has a KBJU value worth tracking (salt, water,
  // spices to taste) or even exists in Open Food Facts. Without this, such
  // rows had no way into a recipe/custom food - the combobox only ever
  // called onSelect from a picked search result.
  const addManually = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    select({
      barcode: null,
      name: trimmed,
      caloriesPer100g: null,
      proteinPer100g: null,
      carbsPer100g: null,
      fatPer100g: null,
      alcoholPer100g: null,
    });
  };

  const hasAnyResults = matchingCustomFoods.length > 0 || referenceMatches.length > 0 || results.length > 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          placeholder="Найти продукт: рис, курица, творог…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), search())}
        />
        <Button type="button" variant="outline" onClick={search} disabled={isPending} title="Искать в Open Food Facts">
          <Search className="h-4 w-4" />
        </Button>
      </div>
      {query.trim() && (
        <button
          type="button"
          onClick={addManually}
          className="self-start text-xs text-muted-foreground underline-offset-2 hover:underline"
        >
          Добавить «{query.trim()}» вручную, без данных КБЖУ
        </button>
      )}
      {hasAnyResults && (
        <div className="max-h-72 overflow-y-auto rounded-lg border border-border">
          {referenceMatches.length > 0 && (
            <>
              <span className="block px-3 py-1 text-xs font-medium text-muted-foreground">
                База продуктов
              </span>
              {referenceMatches.map((food) => (
                <button
                  key={food.name}
                  type="button"
                  onClick={() => select(referenceToFood(food))}
                  className="flex w-full flex-col items-start gap-0.5 border-b border-border px-3 py-2 text-left text-sm last:border-0 hover:bg-muted sm:flex-row sm:items-baseline sm:justify-between sm:gap-3"
                >
                  <span className="font-medium">{food.name}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {food.caloriesPer100g} ккал · Б {food.proteinPer100g} · Ж {food.fatPer100g} · У {food.carbsPer100g}
                  </span>
                </button>
              ))}
            </>
          )}
          {matchingCustomFoods.length > 0 && (
            <>
              <span className="block px-3 py-1 text-xs font-medium text-muted-foreground">
                Мои продукты
              </span>
              {matchingCustomFoods.map((food) => (
                <button
                  key={food.id}
                  type="button"
                  onClick={() => select(toNormalizedFood(food))}
                  className="flex w-full flex-col items-start gap-0.5 border-b border-border px-3 py-2 text-left text-sm last:border-0 hover:bg-muted"
                >
                  <span className="font-medium">{food.name}</span>
                  {food.caloriesPer100g !== null && (
                    <span className="text-xs text-muted-foreground">
                      {food.caloriesPer100g} ккал / 100г
                    </span>
                  )}
                </button>
              ))}
            </>
          )}
          {results.map((food, i) => (
            <button
              key={`${food.barcode ?? food.name}-${i}`}
              type="button"
              onClick={() => select(food)}
              className="flex w-full flex-col items-start gap-0.5 border-b border-border px-3 py-2 text-left text-sm last:border-0 hover:bg-muted"
            >
              <span className="font-medium">{food.name}</span>
              {food.caloriesPer100g !== null && (
                <span className="text-xs text-muted-foreground">
                  {food.caloriesPer100g} ккал / 100г
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
