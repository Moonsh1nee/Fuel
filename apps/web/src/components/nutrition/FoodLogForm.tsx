"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ChevronDown } from "lucide-react";
import { createFoodLog } from "@/lib/actions/nutrition";
import { scaleMacrosByGrams, type MacrosPer100g } from "@fuel/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { FoodSearchCombobox } from "@/components/nutrition/FoodSearchCombobox";
import { BarcodeScannerDialog } from "@/components/nutrition/BarcodeScannerDialog";
import type { NormalizedFood } from "@/lib/food-search";

const MEALS = [
  { value: "BREAKFAST", label: "Завтрак" },
  { value: "LUNCH", label: "Обед" },
  { value: "DINNER", label: "Ужин" },
  { value: "SNACK", label: "Перекус" },
] as const;

/** Picks the meal that is most likely right now, so the default is rarely wrong. */
function defaultMeal(): string {
  const hour = new Date().getHours();
  if (hour < 11) return "BREAKFAST";
  if (hour < 16) return "LUNCH";
  if (hour < 22) return "DINNER";
  return "SNACK";
}

export function FoodLogForm({ date, onAdded }: { date: Date; onAdded: () => void }) {
  const [mealType, setMealType] = useState<string>(defaultMeal);
  const [name, setName] = useState("");
  const [source, setSource] = useState<MacrosPer100g | null>(null);
  const [grams, setGrams] = useState("100");
  const [manualOpen, setManualOpen] = useState(false);
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [alcoholGrams, setAlcoholGrams] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const applyFood = (food: NormalizedFood) => {
    setName(food.name);
    setSource({
      caloriesPer100g: food.caloriesPer100g,
      proteinPer100g: food.proteinPer100g,
      carbsPer100g: food.carbsPer100g,
      fatPer100g: food.fatPer100g,
      alcoholPer100g: food.alcoholPer100g ?? null,
    });
    setGrams("100");
    setManualOpen(false);
  };

  const reset = () => {
    setName("");
    setSource(null);
    setGrams("100");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setAlcoholGrams("");
    setManualOpen(false);
  };

  const scaled = source ? scaleMacrosByGrams(source, Number(grams) || 0) : null;

  const onSubmit = () => {
    if (!name.trim()) return;

    const macros = scaled ?? {
      calories: calories ? Number(calories) : undefined,
      protein: protein ? Number(protein) : undefined,
      carbs: carbs ? Number(carbs) : undefined,
      fat: fat ? Number(fat) : undefined,
      alcohol: alcoholGrams ? Number(alcoholGrams) : undefined,
    };

    startTransition(async () => {
      try {
        await createFoodLog({
          date,
          mealType,
          name: name.trim(),
          calories: macros.calories ?? undefined,
          protein: macros.protein ?? undefined,
          carbs: macros.carbs ?? undefined,
          fat: macros.fat ?? undefined,
          alcoholGrams: macros.alcohol ?? undefined,
          gramsLogged: source ? Number(grams) || 0 : undefined,
        });
        toast.success("Запись добавлена");
        reset();
        onAdded();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Не удалось добавить запись");
      }
    });
  };

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 py-4">
        {/* meal as a segmented control: one tap, and the current choice is always visible */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Приём пищи">
          {MEALS.map((meal) => (
            <button
              key={meal.value}
              type="button"
              aria-pressed={mealType === meal.value}
              onClick={() => setMealType(meal.value)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                mealType === meal.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {meal.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex-1">
            <FoodSearchCombobox onSelect={applyFood} />
          </div>
          <Button type="button" variant="outline" onClick={() => setScannerOpen(true)} className="sm:w-auto">
            Штрихкод
          </Button>
        </div>

        {source ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-3">
            <div className="flex items-end gap-3">
              <div className="w-28">
                <Label htmlFor="food-grams" className="text-xs">
                  Граммы
                </Label>
                <Input
                  id="food-grams"
                  type="number"
                  inputMode="numeric"
                  value={grams}
                  onChange={(e) => setGrams(e.target.value)}
                />
              </div>
              <div className="flex flex-1 flex-wrap gap-x-4 gap-y-1 pb-1.5 text-sm">
                <MacroChip label="ккал" value={scaled?.calories} strong />
                <MacroChip label="Б" value={scaled?.protein} />
                <MacroChip label="Ж" value={scaled?.fat} />
                <MacroChip label="У" value={scaled?.carbs} />
                {(scaled?.alcohol ?? 0) > 0 && <MacroChip label="Алк" value={scaled?.alcohol} />}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium">{name}</span>
              <Button type="button" variant="ghost" size="sm" onClick={reset}>
                Сбросить
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div>
              <Label htmlFor="food-name" className="text-xs">
                Название
              </Label>
              <Input
                id="food-name"
                placeholder="Что съел?"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <button
              type="button"
              onClick={() => setManualOpen((open) => !open)}
              aria-expanded={manualOpen}
              className="flex w-fit items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Заполнить КБЖУ вручную
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${manualOpen ? "rotate-180" : ""}`} />
            </button>

            {manualOpen && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <NumberField id="food-calories" label="Калории" value={calories} onChange={setCalories} />
                <NumberField id="food-protein" label="Белки, г" value={protein} onChange={setProtein} />
                <NumberField id="food-fat" label="Жиры, г" value={fat} onChange={setFat} />
                <NumberField id="food-carbs" label="Углеводы, г" value={carbs} onChange={setCarbs} />
                <NumberField id="food-alcohol" label="Алкоголь, г" value={alcoholGrams} onChange={setAlcoholGrams} />
              </div>
            )}
          </div>
        )}

        <Button
          type="button"
          size="lg"
          disabled={isPending || !name.trim()}
          onClick={onSubmit}
          className="disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
        >
          {isPending ? "Добавление…" : "Добавить в дневник"}
        </Button>
      </CardContent>

      <BarcodeScannerDialog open={scannerOpen} onOpenChange={setScannerOpen} onResolved={applyFood} />
    </Card>
  );
}

function MacroChip({ label, value, strong }: { label: string; value: number | null | undefined; strong?: boolean }) {
  return (
    <span className="whitespace-nowrap">
      <span className={strong ? "font-semibold" : "font-medium"}>{value ?? 0}</span>
      <span className="ml-0.5 text-xs text-muted-foreground">{label}</span>
    </span>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Input id={id} type="number" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
