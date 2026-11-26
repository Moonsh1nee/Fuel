import { useState } from "react";
import { FlatList, RefreshControl, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { localCalendarDay } from "@fuel/shared";
import { useAuth } from "@/lib/auth";
import { describeApiError } from "@/lib/api";
import { useDiaryDay } from "@/lib/day";
import { meals, type Meal } from "@/lib/mobile-state";
import { useDaySummary, useDeleteFoodLog, useRestoreFoodLog } from "@/lib/queries";
import { Button, colors, DayPicker, Feedback, QueryState, s } from "@/lib/ui";

export default function DiaryScreen() {
  const router = useRouter();
  const { day, setDay } = useDiaryDay();
  const { session } = useAuth();
  const query = useDaySummary(day);
  const remove = useDeleteFoodLog(), restore = useRestoreFoodLog();
  const [deleted, setDeleted] = useState<{ day: string; id: string; name: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const data = query.data;
  const logs = data?.logs ?? [];
  const incomplete = logs.some(row => row.calories === null);
  async function undo() {
    if (!deleted) return;
    try { await restore.mutateAsync(deleted.id); setDeleted(null); setNotice("Запись восстановлена."); }
    catch (error) { setNotice(describeApiError(error)); }
  }
  return <FlatList style={s.screen} contentContainerStyle={s.content} data={logs} keyExtractor={row => row.id}
    refreshControl={<RefreshControl refreshing={query.isRefetching} tintColor={colors.accent} onRefresh={() => { void query.refetch(); }} />}
    ListHeaderComponent={<View style={{ gap: 14 }}>
      <Text accessibilityRole="header" style={s.title}>Дневник</Text>
      <DayPicker day={day} onChange={value => { setDay(value); setNotice(null); }} />
      <QueryState loading={query.isLoading} error={query.error} retry={query.refetch} />
      {data && logs.length > 0 && <View style={s.card}><Text style={s.heading}>{incomplete ? "Известные калории" : "Съедено"}</Text>
        <Text style={s.title}>{logs.length && logs.every(l => l.calories === null) ? "—" : Math.round(data.summary.totalCalories)} ккал</Text>
        {incomplete && <Text style={s.hint}>У части записей нет данных о калориях. Итог неполный.</Text>}
        <Text style={s.hint}>{(["protein", "fat", "carbs"] as const).map((key, i) => {
          const known = logs.flatMap(row => row[key] === null ? [] : [row[key]]);
          return ["Белки", "Жиры", "Углеводы"][i] + " " + (logs.length && !known.length ? "—" :
            Math.round(known.reduce((a, b) => a + b, 0)) + " г" + (known.length < logs.length ? " (частично)" : ""));
        }).join(" · ")}</Text>
        {data.summary.totalAlcohol > 0 && <Text style={s.hint}>Алкоголь {data.summary.totalAlcohol} г</Text>}
        {data.targets ? <><Text style={s.hint}>{day === localCalendarDay() ? "Цель" : "Сравнение с текущим профилем"} · {data.targets.targetCalories} ккал</Text>
          <Text style={s.hint}>Коридор {data.targets.lowerBound}–{data.targets.upperBound} ккал</Text>
          {!!logs.length && !incomplete && data.progress && <Text style={s.text}>{data.progress.overUpper > 0 ?
            "Выше верхней границы на " + data.progress.overUpper + " ккал" : data.progress.withinBounds ? "В пределах коридора" :
            "До нижней границы " + Math.max(0, data.progress.lowerBound - data.progress.consumedCalories) + " ккал"}</Text>}</> :
          <Text style={s.hint}>Заполните профиль и вес на вкладке «Цели», чтобы рассчитать коридор.</Text>}</View>}
      <Button primary label="Добавить еду" onPress={() => router.navigate("/(tabs)/add")} />
      <Feedback message={notice} />
      {deleted?.day === day && <Button label={"Вернуть «" + deleted.name + "»"} disabled={restore.isPending} onPress={undo} />}
      {data && <Text style={s.heading}>Приёмы пищи</Text>}
    </View>}
    ListEmptyComponent={data ? <Text style={s.hint}>За выбранный день записей пока нет.</Text> : undefined}
    renderItem={({ item }) => <View style={s.card}>
      <Text style={s.heading}>{item.name}</Text><Text style={s.hint}>{meals[item.mealType as Meal] ?? item.mealType}
        {item.gramsLogged != null ? " · " + item.gramsLogged + " г" : ""}</Text>
      <Text style={s.text}>{item.calories == null ? "Калории неизвестны" : Math.round(item.calories) + " ккал"}
        {item.alcoholGrams != null && item.alcoholGrams > 0 ? " · алкоголь " + item.alcoholGrams + " г" : ""}</Text>
      <Button label={"Удалить «" + item.name + "»"} disabled={remove.isPending} onPress={async () => {
        try { await remove.mutateAsync(item.id); setDeleted({ day, id: item.id, name: item.name }); setNotice(null); }
        catch (error) { setNotice(describeApiError(error)); }
      }} /></View>}
    ListFooterComponent={<Text style={s.hint}>{session?.user.email}</Text>} />;
}
