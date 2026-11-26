"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { scaleMacrosByGrams } from "@fuel/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card,CardContent } from "@/components/ui/card";
import { aiConfirmation, blankPer100g, meals, type AiItem, type Meal } from "./diary-view";
import { MacroInputs } from "./FoodLogForm";

const sources = {reference:"Справочник продуктов",custom:"Мой продукт",off:"Open Food Facts"};
const levels = {high:"высокая",medium:"средняя",low:"низкая"};
interface Candidate extends Omit<AiItem,"grams"|"per100g"> {estimatedWeightGrams:number;per100g:AiItem["per100g"]|null}
function errorMessage(code:string|undefined) {
  const errors: Record<string,string> = {
    UNAUTHORIZED:"Войди в аккаунт, чтобы продолжить.", AI_NOT_CONFIGURED:"Распознавание сейчас не настроено.",
    NOTHING_RECOGNIZED:"Продукты не распознаны. Выбери другое фото или введи еду вручную.",
    AI_BUDGET_EXCEEDED:"Лимит распознавания на сегодня исчерпан. Еду можно добавить вручную.",
    AI_BUSY:"Сервис занят. Попробуй ещё раз через минуту.",
    VALIDATION:"Проверь название, вес и пищевую ценность порции.",
    UNSUPPORTED_IMAGE:"Выбери изображение JPEG, PNG, WebP или GIF.",
    IMAGE_TOO_LARGE:"Фото больше 8 МБ. Выбери файл меньшего размера.",
    UPLOAD_TOO_LARGE:"Файл слишком большой. Выбери фото меньшего размера.",
    AI_PROVIDER_FAILED:"Сервис распознавания не ответил. Попробуй ещё раз позже.",
    RATE_LIMITED:"Слишком много запросов. Попробуй позже.", INVALID_INPUT:"Проверь формат фотографии и значения порций.",
    AI_UNAVAILABLE:"Сервис распознавания временно недоступен.", PAYLOAD_TOO_LARGE:"Файл слишком большой. Выбери фото меньшего размера.",
  };
  return errors[code??""] ?? "Запрос не выполнен. Проверь соединение и попробуй ещё раз.";
}
export function AiPhotoCard({date,mealType,onAdded}:{date:string;mealType:Meal;onAdded:()=>void}) {
  const [items,setItems]=useState<AiItem[]>([]);
  const [estimate,setEstimate]=useState("");
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  async function recognize(file?:File) {
    if(!file || busy) return;
    if(file.size > 8*1024*1024){setStatus(errorMessage("IMAGE_TOO_LARGE"));return;}
    setBusy(true);setStatus("Распознаём продукты…");setEstimate("");setItems([]);
    try {
      const form=new FormData();form.append("image",file);
      const res=await fetch("/api/v1/ai/estimate",{method:"POST",body:form});
      const body=await res.json() as {error?:string;data?:{estimateId:string;items:Candidate[]}};
      if(!res.ok || !body.data) {setStatus(errorMessage(body.error));return;}
      setEstimate(body.data.estimateId);
      setItems(body.data.items.map(item=>({...item,grams:String(item.estimatedWeightGrams),per100g:item.per100g??{...blankPer100g}})));
      setStatus(body.data.items.length ? "Проверь состав и вес каждой порции." : "Продукты не распознаны. Выбери другое фото или введи еду вручную.");
    } catch {setStatus(errorMessage(undefined));} finally {setBusy(false);}
  }
  async function save(e:React.FormEvent) {
    e.preventDefault(); if(busy || !estimate || !items.length) return;setBusy(true);setStatus("");
    try {
      const res=await fetch("/api/v1/ai/confirm",{method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({estimateId:estimate,date,mealType,items:items.map(aiConfirmation)})});
      const body=await res.json() as {error?:string;data?:{created:number}};
      if(!res.ok || !body.data){setStatus(errorMessage(body.error));return;}
      setStatus("Добавлено записей: "+body.data.created);setItems([]);setEstimate("");onAdded();
    } catch {setStatus(errorMessage(undefined));} finally {setBusy(false);}
  }
  function edit(id:string,patch:Partial<AiItem>){setItems(rows=>rows.map(row=>row.id===id?{...row,...patch}:row));}
  return <Card><CardContent className="space-y-3">
    <Label htmlFor="meal-photo">Фото еды</Label>
    <p className="text-sm text-muted-foreground">Модель оценивает состав и вес. Калорийность берётся из справочника или из введённых тобой данных.</p>
    <Input id="meal-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value="";void recognize(f);}}/>
    {status && <p role="status" className="text-sm">{status}</p>}
    {!!items.length && <form onSubmit={save} className="space-y-4"><fieldset disabled={busy} className="space-y-3">
      {items.map(item=>{
        const scaled = Number(item.grams)>0 ? scaleMacrosByGrams(item.per100g,Number(item.grams)) : null;
        return <fieldset key={item.id} className="space-y-3 rounded-lg border p-3">
          <legend className="px-1 font-semibold">{item.name || "Компонент"}</legend>
          <p className="text-sm text-muted-foreground">{item.status==="manual"?"Справочные данные не найдены":item.source?sources[item.source]:"Справочные данные"} · Уверенность модели {levels[item.confidence]}</p>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_auto]">
            <div className="col-span-2 sm:col-span-1"><Label htmlFor={item.id+"-name"}>Название</Label><Input id={item.id+"-name"} name="itemName" maxLength={200} required value={item.name} onChange={e=>edit(item.id,{name:e.target.value})}/></div>
            <div><Label htmlFor={item.id+"-grams"}>Вес, г</Label><Input id={item.id+"-grams"} name="grams" type="number" required max={10000} min=".1" step=".1" value={item.grams} onChange={e=>edit(item.id,{grams:e.target.value})}/></div>
            <Button type="button" variant="ghost" size="icon" aria-label={"Убрать "+item.name} onClick={()=>setItems(rows=>rows.filter(row=>row.id!==item.id))}><Trash2/></Button>
          </div>
          {item.status==="manual" && <MacroInputs prefix={item.id} value={item.per100g} onChange={per100g=>edit(item.id,{per100g})}/>}
          <p className="text-sm">В порции <strong>{scaled?.calories??"—"} ккал</strong> · Б {scaled?.protein??"—"} · Ж {scaled?.fat??"—"} · У {scaled?.carbs??"—"} · Алк {scaled?.alcohol??"—"} г</p>
        </fieldset>;
      })}
      <p className="text-sm">{date} · {meals[mealType]}</p>
      <Button type="submit" disabled={busy}>{busy?"Сохранение…":"Подтвердить и записать"}</Button>
    </fieldset></form>}
  </CardContent></Card>;
}
