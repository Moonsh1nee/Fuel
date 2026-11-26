"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomFoodBuilder } from "@/components/nutrition/CustomFoodBuilder";
import { CustomFoodsList, type CustomFoodItem } from "@/components/nutrition/CustomFoodsList";
import { listCustomFoods } from "@/lib/actions/custom-foods";

export function CustomFoodsSection() {
  const [creating,setCreating]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const [error,setError]=useState("");
  const [foods, setFoods] = useState<CustomFoodItem[]>([]);
  const [isPending, startTransition] = useTransition();

  const reload = useCallback(() => {
    startTransition(async () => {
      try {setError("");setFoods(await listCustomFoods());setLoaded(true);}
      catch {setError("Не удалось загрузить свои продукты.");}
    });
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Мои продукты</h2>
        <Button variant={creating?"outline":"default"} onClick={()=>setCreating(!creating)}>{creating?"К списку":"Создать продукт"}</Button>
      </div>
      {creating ? <CustomFoodBuilder onSaved={()=>{setCreating(false);reload();}}/> :
        error ? <p role="alert">{error} <Button variant="link" onClick={reload}>Повторить</Button></p> :
        !loaded || (isPending && foods.length===0) ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <CustomFoodsList foods={foods} onChanged={reload} />
      )}
    </div>
  );
}
