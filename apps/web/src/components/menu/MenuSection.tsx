"use client";

import { useBrowserDay } from "@/components/nutrition/use-browser-day";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ShoppingCart } from "lucide-react";
import { localCalendarDay, isCalendarDay } from "@fuel/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MonthGrid, type MenuEntryItem } from "./MonthGrid";
import { DayDetailDialog } from "./DayDetailDialog";
import { GenerateMonthDialog } from "./GenerateMonthDialog";
import { ShoppingListDialog } from "./ShoppingListDialog";
import { listMenuEntries } from "@/lib/actions/menu";
import { dayCaption, meals, moveDay, type Meal } from "@/components/nutrition/diary-view";

const modes = {day:"День",week:"Неделя",month:"Месяц"};
type Mode = keyof typeof modes;
const monthFormat = new Intl.DateTimeFormat("ru-RU",{month:"long",year:"numeric"});
function localNoon(key:string) { return new Date(key+"T12:00:00"); }
function entryDay(entry:MenuEntryItem){return entry.dayKey ?? new Date(entry.date).toISOString().slice(0,10);}

export function MenuSection({userId}:{userId:string}) {
  const today=useBrowserDay();
  const [chosenDay,setAnchor]=useState("");
  const anchor=chosenDay || today;
  const [mode,setMode]=useState<Mode>("week");
  const [selectedDay,setSelectedDay]=useState<Date|null>(null);
  const [generateOpen,setGenerateOpen]=useState(false);
  const [shoppingOpen,setShoppingOpen]=useState(false);

  const date=anchor ? localNoon(anchor) : null;
  const year=date?.getFullYear()??0,month=(date?.getMonth()??0)+1;
  const weekStart=anchor && moveDay(anchor,-(((date?.getDay()??0)+6)%7));
  const days=mode==="week" && weekStart ? Array.from({length:7},(_,i)=>moveDay(weekStart,i)) : anchor ? [anchor]:[];
  const months=Array.from(new Set(days.map(day=>day.slice(0,7))));
  const query=useQuery({queryKey:["menu",userId,...months],enabled:!!anchor,queryFn:async()=>{
    const groups=await Promise.all(months.map(key=>{const [y,m]=key.split("-").map(Number);return listMenuEntries(y,m);}));
    return groups.flat();
  }});
  const entries=query.data??[];
  const reload=()=>{void query.refetch();};
  function shift(direction:number) {
    if(mode==="month") setAnchor(localCalendarDay(new Date(year,month-1+direction,1)));
    else setAnchor(moveDay(anchor,direction*(mode==="week"?7:1)));
  }
  const openDay=(value:Date)=>{setSelectedDay(value);};
  if(!anchor || !date)return <p role="status">Загружаем меню…</p>;
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div role="group" aria-label="Вид меню" className="flex flex-wrap gap-1">
        {Object.entries(modes).map(([key,label])=><Button key={key} variant={mode===key?"default":"outline"} aria-pressed={mode===key} onClick={()=>setMode(key as Mode)}>{label}</Button>)}
      </div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>setShoppingOpen(true)}><ShoppingCart/>Список покупок</Button>
        <Button variant="outline" onClick={()=>setGenerateOpen(true)}>Сгенерировать месяц</Button></div>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="icon" aria-label="Предыдущий период" onClick={()=>shift(-1)}><ChevronLeft/></Button>
      <Input className="w-auto" aria-label="Дата меню" name="menu-date" id="menu-date" type="date" value={anchor} onChange={e=>{if(isCalendarDay(e.target.value))setAnchor(e.target.value);}}/>
      <Button variant="outline" size="icon" aria-label="Следующий период" onClick={()=>shift(1)}><ChevronRight/></Button>
      <Button variant="ghost" onClick={()=>setAnchor("")}>К сегодня</Button>
    </div>
    {query.isError ? <p role="alert">Не удалось загрузить меню. <Button variant="link" onClick={reload}>Повторить</Button></p> :
      query.isPending ? <p role="status">Загружаем меню…</p> :
      mode==="month" ? <section><h2 className="mb-3 text-xl font-semibold capitalize">{monthFormat.format(date)}</h2>
        <MonthGrid year={year} month={month} entries={entries} onDayClick={d=>{if(d.getMonth()===date.getMonth())openDay(d);else{setAnchor(localCalendarDay(d));setMode("day");}}}/></section> :
      <div className="divide-y rounded-lg border bg-card px-4">{days.map(day=>{
        const list=entries.filter(row=>entryDay(row)===day);
        return <section key={day} className="py-3">
          <h2><button className="text-left font-semibold hover:underline" onClick={()=>openDay(localNoon(day))}>{dayCaption(day,today)}</button></h2>
          {list.length ? <ul className="space-y-2">{list.map(row=><li key={row.id} className="grid gap-x-3 text-sm sm:grid-cols-[6rem_1fr]">
            <span className="text-muted-foreground">{meals[row.mealType as Meal]}</span><span>{row.recipe.name} · {row.servings} порц.</span></li>)}</ul> :
            <p className="text-sm text-muted-foreground">Ничего не запланировано</p>}
        </section>;
      })}</div>}
    <DayDetailDialog date={selectedDay} entries={selectedDay ? entries.filter(e=>entryDay(e)===localCalendarDay(selectedDay)) : []} onOpenChange={open=>{if(!open)setSelectedDay(null);}} onChanged={reload}/>
    <GenerateMonthDialog open={generateOpen} onOpenChange={setGenerateOpen} year={year} month={month} onGenerated={reload}/>
    <ShoppingListDialog open={shoppingOpen} onOpenChange={setShoppingOpen} year={year} month={month}/>
  </section>;
}
