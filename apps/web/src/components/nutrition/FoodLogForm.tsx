"use client";

import { useState } from "react";
import { scaleMacrosByGrams, type MacrosPer100g } from "@fuel/shared";
import { createFoodLog } from "@/lib/actions/nutrition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { FoodSearchCombobox } from "./FoodSearchCombobox";
import { BarcodeScannerDialog } from "./BarcodeScannerDialog";
import { blankPer100g, nutrientFields, type Meal } from "./diary-view";
import type { NormalizedFood } from "@/lib/food-search";

export function FoodLogForm({date,mealType,onAdded}:{date:string;mealType:Meal;onAdded:()=>void}) {
  const [food,setFood]=useState<NormalizedFood|null>(null);
  const [grams,setGrams]=useState("100");
  const [manual,setManual]=useState(false);
  const [scan,setScan]=useState(false);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  function select(next:NormalizedFood) {setFood(next);setGrams("100");setManual(next.caloriesPer100g===null);setStatus("");}
  const scaled=food && grams && Number(grams)>0 ? scaleMacrosByGrams(food,Number(grams)) : null;
  async function save(e:React.FormEvent) {
    e.preventDefault(); if(!food?.name.trim() || !scaled || busy) return;
    setBusy(true);setStatus("");
    try {
      await createFoodLog({date,mealType,name:food.name.trim(),gramsLogged:Number(grams),
        calories:scaled.calories, protein:scaled.protein, carbs:scaled.carbs, fat:scaled.fat, alcoholGrams:scaled.alcohol});
      setFood(null);setStatus("Запись добавлена");onAdded();
    } catch {setStatus("Не удалось сохранить запись. Проверь значения и попробуй ещё раз.");} finally {setBusy(false);}
  }
  return <Card><CardContent className="space-y-3">
    {!food ? <>
      <FoodSearchCombobox onSelect={select}/>
      <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>setScan(true)}>Штрихкод</Button>
        <Button variant="ghost" onClick={()=>select({name:"",barcode:null,...blankPer100g})}>Ввести вручную</Button></div>
      </> : <form onSubmit={save} className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1"><Label htmlFor="food-name">Название продукта</Label><Input id="food-name" name="name" required maxLength={200} value={food.name} onChange={e=>setFood({...food,name:e.target.value})}/></div>
        <Button type="button" variant="ghost" onClick={()=>setFood(null)}>Сменить</Button>
      </div>
      <div><Label htmlFor="food-grams">Вес порции, г</Label><Input className="max-w-40" id="food-grams" name="grams" type="number" max={10000} min=".1" step=".1" required value={grams} onChange={e=>setGrams(e.target.value)}/></div>
      <p className="text-sm">В порции <strong>{scaled?.calories ?? "—"} ккал</strong> · Б {scaled?.protein ?? "—"} · Ж {scaled?.fat ?? "—"} · У {scaled?.carbs ?? "—"} · Алк {scaled?.alcohol ?? "—"} г</p>
      <Button type="button" variant="outline" aria-expanded={manual} onClick={()=>setManual(!manual)}>{manual?"Свернуть КБЖУ":"Указать КБЖУ вручную"}</Button>
      {manual && <MacroInputs prefix="food" value={food} onChange={next=>setFood({...food,...next})}/>}
      <Button className="w-full" type="submit" disabled={busy || !scaled || !food.name.trim()}>{busy?"Сохранение…":"Добавить в дневник"}</Button>
    </form>}
    {status && <p role="status" className="text-sm">{status}</p>}
    <BarcodeScannerDialog open={scan} onOpenChange={setScan} onResolved={select}/>
  </CardContent></Card>;
}

export function MacroInputs({prefix,value,onChange}:{prefix:string;value:MacrosPer100g;onChange:(next:MacrosPer100g)=>void}) {
  return <fieldset className="space-y-2"><legend className="font-medium">Пищевая ценность на 100 г</legend>
    <p className="text-xs text-muted-foreground">Оставь поле пустым, если значение неизвестно.</p>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{nutrientFields.map(([key,label])=>{
      const id=prefix+"-"+key;
      return <div key={key}><Label htmlFor={id}>{label}</Label><Input id={id} name={key} type="number" min="0" step="any" value={value[key]??""}
        onChange={e=>onChange({...value,[key]:e.target.value==="" ? null : Number(e.target.value)})}/></div>;
    })}</div></fieldset>;
}
