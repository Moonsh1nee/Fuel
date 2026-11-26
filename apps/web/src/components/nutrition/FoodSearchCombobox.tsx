"use client";

import { useEffect, useId, useRef, useMemo, useState, useTransition } from "react";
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

export function FoodSearchCombobox({ onSelect, label = "Поиск продукта" }: { label?: string; onSelect: (food: NormalizedFood) => void }) {
  const id = useId();
  const seq = useRef(0);
  const [status,setStatus] = useState("");
  const [libraryError,setLibraryError] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NormalizedFood[]>([]);
  const [customFoods, setCustomFoods] = useState<CustomFoodItem[]>([]);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    listCustomFoods()
      .then(setCustomFoods)
      .catch(() => setLibraryError(true));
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
    const request = ++seq.current;
    setStatus("");
    startTransition(async () => {
      try {
        const res = await fetch(`/api/foods/search?q=${encodeURIComponent(query.trim())}`);
        if (!res.ok) throw new Error("search failed");
        const body = (await res.json()) as { results: NormalizedFood[] };
        if (request !== seq.current) return;
        setResults(body.results);
        if (!body.results.length) setStatus("В Open Food Facts совпадений нет.");
      } catch {
        if (request !== seq.current) return;
        setStatus("Не удалось выполнить поиск в Open Food Facts. Можно повторить поиск или ввести продукт вручную.");
        setResults([]);
      }
    });
  };

  const select = (food: NormalizedFood) => {
    ++seq.current; setStatus("");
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
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <div className="flex min-w-0 gap-2">
        <Input
          id={id} name="foodSearch" placeholder="Рис, курица, творог…"
          value={query}
          onChange={(e) => {++seq.current;setResults([]);setStatus("");setQuery(e.target.value);}}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), search())}
        />
        <Button type="button" variant="outline" onClick={search} disabled={isPending || !query.trim()} aria-label="Поиск в Open Food Facts" title="Искать в Open Food Facts">
          <Search className="h-4 w-4" />
        </Button>
      </div>
      {status && <p role="status" className="text-sm">{status}</p>}
      {libraryError && <p role="status" className="text-xs text-muted-foreground">Свои продукты не загрузились. Справочник и ручной ввод доступны.</p>}
      {query.trim() && (
        <button
          type="button"
          onClick={addManually}
          className="max-w-full self-start text-left break-all text-sm text-muted-foreground underline-offset-2 hover:underline"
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
