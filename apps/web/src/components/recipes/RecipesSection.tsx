"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { RecipeForm } from "@/components/recipes/RecipeForm";
import { RecipesList, type RecipeItem } from "@/components/recipes/RecipesList";
import { listRecipes } from "@/lib/actions/recipes";

export function RecipesSection() {
  const [recipes, setRecipes] = useState<RecipeItem[]>([]);
  const [search,setSearch] = useState("");
  const [creating,setCreating] = useState(false);
  const [error,setError] = useState("");
  const [loaded,setLoaded] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<RecipeItem | null>(null);
  const [isPending, startTransition] = useTransition();

  const reload = useCallback(() => {
    startTransition(async () => {
      try { setError(""); setRecipes(await listRecipes()); setLoaded(true); }
      catch { setError("Не удалось загрузить рецепты."); }
    });
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const filtered = recipes.filter(recipe=>recipe.name.toLocaleLowerCase("ru").includes(search.trim().toLocaleLowerCase("ru")));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Рецепты</h1>
        {!creating && !editingRecipe && <Button onClick={()=>setCreating(true)}>Новый рецепт</Button>}
      </div>
      {(creating || editingRecipe) && (
      <RecipeForm
        key={editingRecipe?.id ?? "new"}
        initialRecipe={editingRecipe ?? undefined}
        onSaved={() => {
          reload();
          setCreating(false);
          setEditingRecipe(null);
        }}
        onCancel={() => {setEditingRecipe(null);setCreating(false);}}
      />)}
      {error && <p role="alert">{error} <Button variant="link" onClick={reload}>Повторить</Button></p>}
      {!creating && !editingRecipe && !error && (!loaded || (isPending && recipes.length === 0) ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <section className="space-y-3">
          {recipes.length > 0 && <div className="max-w-md space-y-1"><Label htmlFor="recipe-search">Поиск по рецептам</Label>
            <Input id="recipe-search" name="recipeSearch" type="search" value={search} onChange={e=>setSearch(e.target.value)}/></div>}
          {recipes.length>0 && !filtered.length ? <p role="status">Рецептов с таким названием нет.</p> :
            <RecipesList recipes={filtered} onChanged={reload} onEdit={setEditingRecipe}/>}
        </section>
      ))}
    </div>
  );
}
