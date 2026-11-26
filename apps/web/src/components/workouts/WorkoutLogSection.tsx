"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useBrowserDay } from "@/components/nutrition/use-browser-day";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isCalendarDay } from "@fuel/shared";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkoutLogForm } from "@/components/workouts/WorkoutLogForm";
import { WorkoutLogList, type WorkoutLogItem } from "@/components/workouts/WorkoutLogList";
import { VolumeTrendChart } from "@/components/workouts/VolumeTrendChart";
import { listWorkoutLogs } from "@/lib/actions/workouts";

export function WorkoutLogSection() {
  const today=useBrowserDay();
  const [chosen,setChosen]=useState("");
  const day=chosen || today;
  const [logs, setLogs] = useState<WorkoutLogItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [, startTransition] = useTransition();

  const reload = useCallback(() => {
    startTransition(async () => {
      const fetched = await listWorkoutLogs();
      setLogs(fetched);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-1"><Label htmlFor="workout-date">Дата тренировки</Label><Input id="workout-date" name="workoutDate" className="w-fit" type="date" max={today} value={day} onChange={e=>{if(isCalendarDay(e.target.value) && e.target.value<=today)setChosen(e.target.value);}}/></div>
      {day && <WorkoutLogForm date={day} onAdded={reload} />}
      <VolumeTrendChart />
      {!loaded ? <Skeleton className="h-32 w-full" /> : <WorkoutLogList logs={logs} onChanged={reload} />}
    </div>
  );
}
