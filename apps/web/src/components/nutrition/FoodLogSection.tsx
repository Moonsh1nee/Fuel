"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CorridorCard } from "@/components/dashboard/CorridorCard";
import { FoodLogForm } from "@/components/nutrition/FoodLogForm";
import { FoodLogList, type FoodLogItem } from "@/components/nutrition/FoodLogList";
import { listFoodLogs } from "@/lib/actions/nutrition";
import type { DailyTargets, MacroEntry } from "@fuel/shared";

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

const dateFormatter = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" });

function toEntries(logs: FoodLogItem[]): MacroEntry[] {
  return logs.map((log) => ({
    calories: log.calories,
    protein: log.protein,
    carbs: log.carbs,
    fat: log.fat,
    alcohol: log.alcoholGrams,
  }));
}

export function FoodLogSection({ targets }: { targets: DailyTargets | null }) {
  const [date, setDate] = useState(() => startOfDay(new Date()));
  const [logs, setLogs] = useState<FoodLogItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isToday = date.getTime() === startOfDay(new Date()).getTime();

  const reload = useCallback(() => {
    startTransition(async () => {
      const fetched = await listFoodLogs(date);
      setLogs(fetched);
      setLoaded(true);
    });
  }, [date]);

  useEffect(() => {
    reload();
  }, [reload]);

  const focusAddForm = () => {
    document.getElementById("add-food")?.scrollIntoView({ behavior: "smooth", block: "center" });
    // Let the scroll start before focusing so the field is visible.
    window.setTimeout(() => document.getElementById("food-name")?.focus(), 250);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-center gap-2">
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => setDate((d) => addDays(d, -1))}
          aria-label="Предыдущий день"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="min-w-32 text-center text-sm font-medium capitalize">
          {dateFormatter.format(date)}
        </span>
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => setDate((d) => addDays(d, 1))}
          disabled={isToday}
          aria-label="Следующий день"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {!loaded && logs.length === 0 ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <CorridorCard entries={toEntries(logs)} targets={targets} dateLabel={dateFormatter.format(date)} />
      )}

      <div id="add-food">
        <FoodLogForm date={date} onAdded={reload} />
      </div>

      {!loaded && logs.length === 0 ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <FoodLogList logs={logs} onChanged={reload} onAddRequest={focusAddForm} />
      )}

      {isPending && <span className="sr-only">Обновляю</span>}
    </div>
  );
}
