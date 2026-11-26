"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ExercisePicker } from "@/components/workouts/ExercisePicker";
import { createWorkoutLog } from "@/lib/actions/workouts";

interface ExerciseSetRow {
  key: number;
  name: string;
  sets: string;
  repsPerSet: string;
  weightKg: string;
}

const emptyRow = (key: number): ExerciseSetRow => ({ key, name: "", sets: "", repsPerSet: "", weightKg: "" });

export function WorkoutLogForm({ date, onAdded }: { date: string; onAdded: () => void }) {
  const nextKey = useRef(1);
  const [durationMinutes, setDurationMinutes] = useState("");
  const [rows, setRows] = useState<ExerciseSetRow[]>([emptyRow(0)]);
  const [isPending, startTransition] = useTransition();

  const updateRow = (index: number, patch: Partial<ExerciseSetRow>) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const onSubmit = () => {
    const exercises = rows
      .filter((row) => row.name.trim())
      .map((row) => ({
        name: row.name.trim(),
        sets: row.sets ? Number(row.sets) : undefined,
        repsPerSet: row.repsPerSet ? Number(row.repsPerSet) : undefined,
        weightKg: row.weightKg ? Number(row.weightKg) : undefined,
      }));
    if (exercises.length === 0) return;

    startTransition(async () => {
      try {
        await createWorkoutLog({
          date,
          durationMinutes: durationMinutes ? Number(durationMinutes) : undefined,
          exercises,
        });
        toast.success("Тренировка добавлена");
        setDurationMinutes("");
        setRows([emptyRow(0)]);
        onAdded();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Не удалось добавить тренировку");
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Добавить тренировку</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5 sm:max-w-xs">
          <Label htmlFor="WorkoutLogForm-durationMinutes">Длительность, мин</Label>
          <Input id="WorkoutLogForm-durationMinutes" name="durationMinutes"
            type="number"
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-2">
          {rows.map((row, index) => (
            <div key={row.key} className="grid grid-cols-2 items-end gap-3 rounded-lg border p-3 lg:grid-cols-[minmax(0,1fr)_repeat(3,5rem)_auto] [&>div:first-child]:col-span-full lg:[&>div:first-child]:col-span-1">
              <ExercisePicker value={row.name} onChange={(name) => updateRow(index, { name })} />
              <div className="flex flex-col gap-1">
                <Label htmlFor={"WorkoutLogForm-sets-" + index} className="text-xs">Сеты</Label>
                <Input id={"WorkoutLogForm-sets-" + index} name="sets"
                  type="number"
                  value={row.sets}
                  onChange={(e) => updateRow(index, { sets: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor={"WorkoutLogForm-repsPerSet-" + index} className="text-xs">Повт.</Label>
                <Input id={"WorkoutLogForm-repsPerSet-" + index} name="repsPerSet"
                  type="number"
                  value={row.repsPerSet}
                  onChange={(e) => updateRow(index, { repsPerSet: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor={"WorkoutLogForm-weightKg-" + index} className="text-xs">Вес, кг</Label>
                <Input id={"WorkoutLogForm-weightKg-" + index} name="weightKg"
                  type="number"
                  value={row.weightKg}
                  onChange={(e) => updateRow(index, { weightKg: e.target.value })}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={"Удалить упражнение " + (index + 1)}
                onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
                disabled={rows.length === 1}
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
            <Plus className="h-3.5 w-3.5" /> Упражнение
          </Button>
        </div>

        <Button type="button" disabled={isPending} onClick={onSubmit}>
          {isPending ? "Сохранение..." : "Сохранить тренировку"}
        </Button>
      </CardContent>
    </Card>
  );
}
