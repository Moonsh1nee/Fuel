import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { scaleMacrosByGrams, type MacrosPer100g } from "@fuel/shared";
import { useAuth } from "./auth";
import { AccountGate } from "./account-gate";
import { describeApiError } from "./api";
import { useDiaryDay } from "./day";
import { decimal, meals, parseFuelLink, type Meal } from "./mobile-state";
import { useAddFoodLog, useResource } from "./queries";
import { Button, DayPicker, Feedback, Field, MealPicker, QueryState, Screen, s } from "./ui";

interface Ingredient { id: string; name: string; grams: number }
interface Food extends MacrosPer100g { id: string; name: string; components: Ingredient[] }
interface Recipe {
  id: string; name: string; description: string | null; instructions: string;
  servings: number; mealType: Meal; prepMinutes: number | null; cookMinutes: number | null;
  caloriesPerServing: number | null; proteinPerServing: number | null; fatPerServing: number | null;
  carbsPerServing: number | null; alcoholPerServing: number | null; ingredients: Ingredient[];
}

export function QrScreen({ kind }: { kind: "food" | "recipe" }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const valid = typeof id === "string" && !!parseFuelLink("/" + kind + "/" + id);
  return <AccountGate>{valid ? <Detail key={kind + id} kind={kind} id={id} /> : <Screen title="Некорректная ссылка">
    <Button label="К дневнику" onPress={() => router.replace("/(tabs)")} /></Screen>}</AccountGate>;
}

function Detail({ kind, id }: { kind: "food" | "recipe"; id: string }) {
  const router = useRouter();
  const { signOut } = useAuth();
  const query = useResource<Food | Recipe>([kind, id], (kind === "food" ? "/custom-foods/" : "/recipes/") + encodeURIComponent(id));
  const { day, setDay } = useDiaryDay(), add = useAddFoodLog();
  const [quantity, setQuantity] = useState(kind === "food" ? "100" : "1");
  const [meal, setMeal] = useState<Meal | null>(null), [notice, setNotice] = useState<string | null>(null);
  const data = query.data;
  const recipe = data && "ingredients" in data ? data : null;
  const food = data && "components" in data ? data : null;
  const chosenMeal = meal ?? recipe?.mealType ?? "SNACK";
  const qty = decimal(quantity);
  const nutrition = food ?? (recipe && { caloriesPer100g: recipe.caloriesPerServing, proteinPer100g: recipe.proteinPerServing,
    carbsPer100g: recipe.carbsPerServing, fatPer100g: recipe.fatPerServing, alcoholPer100g: recipe.alcoholPerServing });
  const scaled = nutrition && qty > 0 && qty <= (recipe ? 100 : 10000) ? scaleMacrosByGrams(nutrition, food ? qty : qty * 100) : null;
  async function save() {
    if (!scaled || !data) return;
    try {
      await add.mutateAsync({ date: day, mealType: chosenMeal, name: data.name, gramsLogged: food ? qty : undefined,
        calories: scaled.calories ?? undefined, carbs: scaled.carbs ?? undefined, fat: scaled.fat ?? undefined,
        protein: scaled.protein ?? undefined, alcoholGrams: scaled.alcohol ?? undefined });
      setNotice("Добавлено за " + day + ".");
    } catch (e) { setNotice(describeApiError(e)); }
  }
  return <Screen title={data?.name ?? (kind === "food" ? "Мой продукт" : "Мой рецепт")}>
    <Text style={s.hint}>QR открывает запись в аккаунте владельца.</Text>
    <QueryState loading={query.isLoading} error={query.error} retry={query.refetch} />
    {query.isError && <Button label="Сменить аккаунт" onPress={() => { void signOut().catch(error => setNotice(describeApiError(error))); }} />}
    <Feedback message={notice} />
    {data && <>
      {recipe && <View style={s.card}><Text style={s.heading}>Рецепт · {meals[recipe.mealType]}</Text>
        {!!recipe.description && <Text style={s.text}>{recipe.description}</Text>}
        <Text style={s.hint}>Порций по рецепту: {recipe.servings}</Text>
        {recipe.prepMinutes != null && <Text style={s.hint}>Подготовка: {recipe.prepMinutes} мин</Text>}
        {recipe.cookMinutes != null && <Text style={s.hint}>Приготовление: {recipe.cookMinutes} мин</Text>}</View>}
      <View style={s.card}><Text style={s.heading}>Состав</Text>
        {(recipe?.ingredients ?? food?.components ?? []).map(i => <Text key={i.id} style={s.text}>{i.name} · {i.grams} г</Text>)}
        {recipe?.instructions ? <><Text style={s.heading}>Приготовление</Text><Text style={s.text}>{recipe.instructions}</Text></> : null}</View>
      <View style={s.card}><Field label={food ? "Порция, г" : "Количество порций"} value={quantity} keyboardType="decimal-pad" onChangeText={setQuantity} />
        {scaled && <Text style={s.text}>{scaled.calories ?? "—"} ккал · Б {scaled.protein ?? "—"} · Ж {scaled.fat ?? "—"} · У {scaled.carbs ?? "—"} · алкоголь {scaled.alcohol ?? "—"} г</Text>}
        <DayPicker day={day} onChange={setDay} /><MealPicker value={chosenMeal} onChange={setMeal} /></View>
      <Button primary label="Добавить в дневник" onPress={save} disabled={add.isPending || !scaled} /></>}
    <Button label="К дневнику" onPress={() => router.replace("/(tabs)")} />
  </Screen>;
}
