"use client";

import { useEffect, useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { listExerciseLibrary } from "@/lib/actions/workouts";

export function ExercisePicker({ value, onChange }: { value: string; onChange: (name:string)=>void }) {
  const id = useId();
  const [options,setOptions] = useState<{id:string;name:string;muscleGroup:string}[]>([]);
  const [error,setError] = useState(false);
  useEffect(()=>{
    let active = true;
    listExerciseLibrary().then(items=>{if(active) setOptions(items);})
      .catch(()=>{if(active) setError(true);});
    return ()=>{active=false;};
  },[]);
  return <div className="min-w-0 space-y-1">
    <Label htmlFor={id}>Упражнение</Label>
    <Input id={id} name="exerciseName" list={id+"-options"} value={value} placeholder="Введи или выбери" onChange={e=>onChange(e.target.value)}/>
    <datalist id={id+"-options"}>{options.map(option=><option key={option.id} value={option.name}>{option.muscleGroup}</option>)}</datalist>
    {error && <p role="status" className="text-xs">Библиотека не загрузилась. Введи название вручную.</p>}
  </div>;
}
