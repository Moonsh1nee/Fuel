"use client";

import { useBrowserDay } from "./use-browser-day";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { isCalendarDay, type DailyTargets } from "@fuel/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CorridorCard } from "@/components/dashboard/CorridorCard";
import { FoodLogList, type FoodLogItem } from "./FoodLogList";
import { FoodLogForm } from "./FoodLogForm";
import { AiPhotoCard } from "./AiPhotoCard";
import { dayCaption, defaultMeal, meals, moveDay, type Meal } from "./diary-view";
import { RecentPortions } from "./RecentPortions";

export function FoodLogSection({addInitially,userId}: {addInitially:boolean;userId:string}) {
  const today = useBrowserDay();
  const [chosenDay, setDay] = useState("");
  const day = chosenDay || today;
  const [adding,setAdding] = useState(addInitially);
  const [method,setMethod] = useState<"search"|"photo">("search");
  const [meal,setMeal] = useState<Meal>(defaultMeal);
  const cache = useQueryClient();

  const dateLabel = day ? dayCaption(day,today) : "";
  const query = useQuery({queryKey:["diary",userId,day],enabled:!!day, queryFn:async ({signal})=>{
    const res=await fetch("/api/v1/days/"+day,{signal,cache:"no-store"});
    if(!res.ok) throw new Error("Дневник не загрузился");
    const body=await res.json() as {data:{logs:FoodLogItem[];targets:DailyTargets|null}};
    return body.data;
  }});
  function refresh() {
    void query.refetch();
    void cache.invalidateQueries({ queryKey: ["recent-food", userId] });
    void cache.invalidateQueries({ queryKey: ["dashboard", userId] });
  }
  if (!day) return <p role="status">Загружаем дневник…</p>;
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="icon" disabled={day <= "0001-01-01"} aria-label="Предыдущий день" onClick={()=>setDay(moveDay(day,-1))}><ChevronLeft/></Button>
      <Input className="w-auto" aria-label="Дата дневника" name="diary-date" id="diary-date" type="date" max={today} value={day} onChange={e=>{const value=e.target.value; if(isCalendarDay(value) && value<=today) setDay(value);}}/>
      <Button variant="outline" size="icon" disabled={day>=today} aria-label="Следующий день" onClick={()=>setDay(moveDay(day,1))}><ChevronRight/></Button>
      {day!==today && <Button variant="ghost" onClick={()=>setDay("")}>К сегодня</Button>}
    </div>
    {query.isError ? <div role="alert">Не удалось загрузить дневник. <Button variant="link" onClick={()=>void query.refetch()}>Повторить</Button></div>
      : query.data ? <CorridorCard entries={query.data.logs.map(l=>({...l,alcohol:l.alcoholGrams}))} targets={query.data.targets} dateLabel={dateLabel}/> : <p role="status">Загружаем записи…</p>}
    {!adding ? <Button onClick={()=>setAdding(true)}><Plus/>Добавить еду</Button> :
      <section id="add-food" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Добавить еду</h2><Button variant="ghost" onClick={()=>setAdding(false)}>Свернуть</Button></div>
        <p className="text-sm text-muted-foreground">Дата записи · {dateLabel}</p>
        <div role="group" aria-label="Приём пищи" className="flex flex-wrap gap-1">{Object.entries(meals).map(([key,label])=><Button key={key} variant={key===meal?"default":"outline"} aria-pressed={key===meal} onClick={()=>setMeal(key as Meal)}>{label}</Button>)}</div>
        <RecentPortions userId={userId} date={day} mealType={meal} onAdded={refresh}/>
        <div role="group" aria-label="Способ добавления" className="flex flex-wrap gap-2">
          <Button variant={method==="search"?"secondary":"ghost"} aria-pressed={method==="search"} onClick={()=>setMethod("search")}>Поиск и ручной ввод</Button>
          <Button variant={method==="photo"?"secondary":"ghost"} aria-pressed={method==="photo"} onClick={()=>setMethod("photo")}>По фото</Button>
        </div>
        {method==="search" ? <FoodLogForm date={day} mealType={meal} onAdded={refresh}/> : <AiPhotoCard date={day} mealType={meal} onAdded={refresh}/>}
      </section>}
    {query.data && <section><h2 className="mb-3 text-xl font-semibold">Записи за день</h2><FoodLogList key={day} logs={query.data.logs} onChanged={refresh}/></section>}
  </section>;
}
