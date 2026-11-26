"use client";

import Link from "next/link";
import { useBrowserDay } from "@/components/nutrition/use-browser-day";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { buildDailyMacroTrend } from "@fuel/shared";
import { Plus } from "lucide-react";
import { loadDashboard } from "@/app/(app)/dashboard/data";
import { Button } from "@/components/ui/button";
import { Card,CardContent,CardHeader,CardTitle } from "@/components/ui/card";
import { CorridorCard } from "./CorridorCard";
import { RecentPortions } from "@/components/nutrition/RecentPortions";
import { NutritionTrendChart } from "./NutritionTrendChart";
import { dayCaption, metric,moveDay } from "@/components/nutrition/diary-view";

export function Dashboard({userId}:{userId:string}) {
  const day=useBrowserDay();
  const cache = useQueryClient();
  const {data,isError,refetch}=useQuery({queryKey:["dashboard",userId,day],enabled:!!day,queryFn:()=>loadDashboard(day)});
  const today=data?.logs.filter(row=>row.dayKey===day)??[];
  const missingCalories = new Set(data?.logs.filter(row=>row.calories===null).map(row=>row.dayKey));
  const points = day && data ? buildDailyMacroTrend(data.logs,moveDay(day,-13),14).map(point=>({
    dateLabel:point.dateLabel,calories:missingCalories.has(point.dateLabel) ? null : point.calories,
  })) : [];
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="page-title">Сводка дня</h1>
      <Button asChild><Link href="/nutrition?add=1"><Plus/>Добавить еду</Link></Button></div>
    {isError ? <div role="alert">Не удалось загрузить сводку. <Button onClick={()=>void refetch()} variant="link">Повторить</Button></div> :
      !data ? <p role="status">Загружаем сводку…</p> : <>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <CorridorCard entries={today} targets={data.targets} dateLabel={dayCaption(day,day)}/>
          <div className="grid gap-4"><section className="rounded-lg border p-4"><RecentPortions userId={userId} date={day} onAdded={() => {
            void refetch();
            void cache.invalidateQueries({ queryKey: ["diary", userId, day] });
            void cache.invalidateQueries({ queryKey: ["recent-food", userId] });
          }}/></section>
          <section className="space-y-3 rounded-lg border p-4">
            <h2 className="text-lg font-semibold">Тренировка сегодня</h2>
            {data.workout ? <><p>{data.workout.durationMinutes!=null && data.workout.durationMinutes+" мин"}</p>
              <ul>{data.workout.exerciseLogs.map(ex=><li key={ex.id}>{ex.name}{ex.sets&&ex.repsPerSet?" · "+ex.sets+" × "+ex.repsPerSet:""}</li>)}</ul></> :
              <p className="text-sm text-muted-foreground">Пока нет записанной тренировки.</p>}
            <Button asChild variant="outline"><Link href="/workouts">Записать тренировку</Link></Button>
          </section></div>
        </div>
        <Card><CardHeader><CardTitle>Калории за 14 дней</CardTitle></CardHeader><CardContent>
          <NutritionTrendChart points={points} targetCalories={data.plan?.targetCalories??null}/>
        </CardContent></Card>
        <div className="grid gap-4 lg:grid-cols-2">
          {data.plan && <section className="space-y-2"><h2 className="text-lg font-semibold">План «{data.plan.name}»</h2>
            {([["Калории","calories",data.plan.targetCalories,"ккал"],["Белки","protein",data.plan.targetProtein,"г"],["Жиры","fat",data.plan.targetFat,"г"],["Углеводы","carbs",data.plan.targetCarbs,"г"]] as const).map(([label,key,target,unit])=>{
              if(target===null) return null;
              const total=metric(today.map(row=>row[key]));
              return <p key={key} className="flex flex-wrap justify-between border-b py-1 text-sm"><span>{label}</span><span>{total.value===null?"—":Math.round(total.value)+(total.complete?"":"⁺")} / {target} {unit}</span></p>;
            })}</section>}
          <section className="space-y-2"><h2 className="text-lg font-semibold">Последние рекорды</h2>
            {data.records.length ? <ul>{data.records.map(r=><li key={r.id} className="flex justify-between gap-2 border-b py-1 text-sm"><span>{r.exerciseName}</span><strong>{r.value} {r.unit}</strong></li>)}</ul> :
            <p className="text-sm text-muted-foreground">Рекордов пока нет.</p>}
          </section>
        </div>
      </>}
  </div>;
}
