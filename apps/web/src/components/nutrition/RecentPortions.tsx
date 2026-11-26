"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { listRecentFoodLogs, repeatFoodLog } from "@/lib/actions/nutrition";
import { defaultMeal, meals, type Meal } from "./diary-view";

export function RecentPortions({userId,date,mealType,onAdded}:{userId:string;date:string;mealType?:Meal;onAdded:()=>void}) {
  const [open,setOpen]=useState(false);
  const [chosenMeal,setChosenMeal]=useState<Meal>(defaultMeal);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const recent=useQuery({queryKey:["recent-food",userId],enabled:open,queryFn:()=>listRecentFoodLogs(8)});
  async function repeat(id:string) {
    setNotice("");setBusy(true);
    try {
      await repeatFoodLog(id,date,mealType??chosenMeal);
      setNotice("Порция добавлена · "+meals[mealType??chosenMeal]+" · "+date);
      onAdded();
    } catch {setNotice("Не удалось повторить запись. Попробуй ещё раз.");}
    finally {setBusy(false);}
  }
  return <details onToggle={e=>setOpen(e.currentTarget.open)} className="min-w-0">
    <summary className="w-fit cursor-pointer py-2 font-medium">Повторить недавнюю порцию</summary>
    {open && <div className="space-y-2">
      {!mealType && <label className="flex flex-wrap items-center gap-2 text-sm">Приём пищи
        <select name="repeatMeal" className="rounded-lg border bg-card px-2" value={chosenMeal} onChange={e=>setChosenMeal(e.target.value as Meal)}>
          {Object.entries(meals).map(([key,label])=><option value={key} key={key}>{label}</option>)}
        </select></label>}
      {recent.isError ? <p role="alert">Недавние записи недоступны. <Button variant="link" onClick={()=>void recent.refetch()}>Повторить</Button></p> :
        recent.isPending ? <p role="status">Загружаем записи…</p> :
          !recent.data.length ? <p className="text-sm text-muted-foreground">Здесь появятся недавно записанные порции.</p> :
          <ul className="divide-y">{recent.data.map(row=><li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>{row.name} · {row.gramsLogged!=null ? row.gramsLogged+" г" : (row.calories??"—")+" ккал"}</span>
            <Button disabled={busy} variant="outline" size="sm" aria-label={"Повторить "+row.name} onClick={()=>void repeat(row.id)}>Повторить</Button>
          </li>)}</ul>}
      {notice && <p role="status">{notice}</p>}
    </div>}
  </details>;
}
