"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteFoodLog, restoreFoodLog, updateFoodLog } from "@/lib/actions/nutrition";
import { meals, type Meal } from "./diary-view";

const fields=[["calories","Ккал"],["protein","Белки, г"],["fat","Жиры, г"],["carbs","Углеводы, г"],["alcoholGrams","Алкоголь, г"]] as const;
export interface FoodLogItem {
  id:string; mealType:string; name:string; calories:number|null; protein:number|null; carbs:number|null; fat:number|null;
  alcoholGrams?:number|null; gramsLogged?:number|null;
}
export function FoodLogList({logs,onChanged}:{logs:FoodLogItem[];onChanged:()=>void}) {
  const [editing,setEditing]=useState<string|null>(null);
  const [deleted,setDeleted]=useState<FoodLogItem[]>([]);
  const [busy,setBusy]=useState(false);
  async function remove(row:FoodLogItem){
    setBusy(true);
    try {await deleteFoodLog(row.id);setDeleted(list=>[...list,row]);onChanged();}
    catch {toast.error("Не удалось удалить запись");} finally {setBusy(false);}
  }
  async function restore(row:FoodLogItem){
    setBusy(true);
    try {await restoreFoodLog(row.id);setDeleted(list=>list.filter(entry=>entry.id!==row.id));onChanged();}
    catch {toast.error("Не удалось восстановить запись");} finally {setBusy(false);}
  }
  return <div className="space-y-2">
    {deleted.map(row=><div key={row.id} role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted p-3">
      <span>Удалено · {row.name}</span><Button variant="outline" disabled={busy} onClick={()=>void restore(row)}>Отменить удаление</Button></div>)}
    {!logs.length && <p className="text-sm text-muted-foreground">В дневнике за этот день пока нет еды.</p>}
    <ul className="divide-y">{logs.map(row=><li key={row.id} className="py-3">
      {editing===row.id ? <EditEntry row={row} onClose={()=>setEditing(null)} onSaved={()=>{setEditing(null);onChanged();}}/> :
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0"><p className="text-xs text-muted-foreground">{meals[row.mealType as Meal]}</p>
            <p className="font-medium">{row.name}{row.gramsLogged!=null && " · "+row.gramsLogged+" г"}</p>
            <p className="text-sm text-muted-foreground">{row.calories??"—"} ккал · Б {row.protein??"—"} · Ж {row.fat??"—"} · У {row.carbs??"—"}{row.alcoholGrams!=null && " · Алк "+row.alcoholGrams+" г"}</p>
          </div>
          <div className="flex gap-1"><Button size="icon" variant="ghost" disabled={busy} aria-label={"Изменить "+row.name} onClick={()=>setEditing(row.id)}><Pencil/></Button>
          <Button size="icon" variant="ghost" disabled={busy} aria-label={"Удалить "+row.name} onClick={()=>void remove(row)}><Trash2/></Button></div>
        </div>}
    </li>)}</ul>
  </div>;
}

function EditEntry({row,onClose,onSaved}:{row:FoodLogItem;onClose:()=>void;onSaved:()=>void}){
  const [draft,setDraft]=useState(row);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function save(e:React.FormEvent){
    e.preventDefault();if(busy)return;setBusy(true);setError("");
    try {await updateFoodLog(row.id,{name:draft.name.trim(),mealType:draft.mealType,gramsLogged:draft.gramsLogged??null,
      ...Object.fromEntries(fields.map(([field])=>[field,draft[field]??null]))});onSaved();}
    catch {setError("Не удалось сохранить изменения. Проверь значения и попробуй ещё раз.");} finally {setBusy(false);}
  }
  function resize(grams:number|null){
    const original=row.gramsLogged;
    const scaled = original && grams!==null ? Object.fromEntries(fields.map(([key])=>{
      const n=row[key], precision=key==="calories"?1:10;
      return [key,n==null ? null : Math.round(n*grams/original*precision)/precision];
    })) : {};
    setDraft({...draft,...scaled,gramsLogged:grams});
  }
  return <form onSubmit={save} className="space-y-3 rounded-lg border p-3">
    <h3 className="font-semibold">Изменить запись</h3>
    <div><Label htmlFor="edit-food-name">Название</Label><Input id="edit-food-name" name="name" maxLength={200} required value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></div>
    <div><Label htmlFor="edit-meal">Приём пищи</Label><select id="edit-meal" name="meal" className="rounded-lg border bg-card px-2" value={draft.mealType} onChange={e=>setDraft({...draft,mealType:e.target.value})}>{Object.entries(meals).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></div>
    <div><Label htmlFor="edit-grams">Вес порции, г</Label><Input id="edit-grams" name="grams" type="number" min=".1" step="any" value={draft.gramsLogged??""} onChange={e=>resize(e.target.value ? Number(e.target.value):null)}/></div>
    <fieldset><legend className="mb-2 text-sm">КБЖУ за всю порцию</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{fields.map(([key,label])=><div key={key}>
      <Label htmlFor={"edit-"+key}>{label}</Label><Input id={"edit-"+key} name={key} type="number" min="0" step={key==="calories"?"1":"any"} value={draft[key]??""} onChange={e=>setDraft({...draft,[key]:e.target.value ? Number(e.target.value):null})}/>
    </div>)}</div></fieldset>
    {error && <p role="alert">{error}</p>}
    <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>Сохранить изменения</Button><Button type="button" variant="ghost" disabled={busy} onClick={onClose}>Отмена</Button></div>
  </form>;
}
