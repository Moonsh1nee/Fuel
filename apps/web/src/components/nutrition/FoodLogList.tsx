"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Plus, Trash2, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { deleteFoodLog } from "@/lib/actions/nutrition";

const MEAL_LABELS: Record<string, string> = {
  BREAKFAST: "Завтрак",
  LUNCH: "Обед",
  DINNER: "Ужин",
  SNACK: "Перекус",
};

export interface FoodLogItem {
  id: string;
  mealType: string;
  name: string;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  alcoholGrams?: number | null;
}

export function FoodLogList({
  logs,
  onChanged,
  onAddRequest,
}: {
  logs: FoodLogItem[];
  onChanged: () => void;
  onAddRequest?: () => void;
}) {
  const [isPending, startTransition] = useTransition();

  const onDelete = (id: string) => {
    startTransition(async () => {
      try {
        await deleteFoodLog(id);
        onChanged();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Не удалось удалить запись");
      }
    });
  };

  if (logs.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <UtensilsCrossed className="h-6 w-6 text-muted-foreground" />
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">Здесь пока пусто</span>
            <span className="text-sm text-muted-foreground">
              Запиши первый приём пищи — это займёт полминуты.
            </span>
          </div>
          {onAddRequest && (
            <Button type="button" onClick={onAddRequest} size="sm">
              <Plus className="h-4 w-4" /> Добавить еду
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {logs.map((log) => (
        <Card key={log.id} className="transition-colors hover:border-ring/40">
          <CardContent className="flex items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">{MEAL_LABELS[log.mealType] ?? log.mealType}</span>
              <span className="truncate font-medium">{log.name}</span>
              <span className="text-xs text-muted-foreground">
                {log.calories ?? 0} ккал · Б {log.protein ?? 0} · Ж {log.fat ?? 0} · У {log.carbs ?? 0}
                {(log.alcoholGrams ?? 0) > 0 ? ` · алк ${log.alcoholGrams} г` : ""}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={isPending}
              onClick={() => onDelete(log.id)}
              aria-label={`Удалить ${log.name}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
