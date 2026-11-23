import { useMemo } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/lib/auth";
import { useDaySummary, useDeleteFoodLog, todayIso } from "@/lib/queries";

const MEAL_LABELS: Record<string, string> = {
  BREAKFAST: "Завтрак",
  LUNCH: "Обед",
  DINNER: "Ужин",
  SNACK: "Перекус",
};

export default function DiaryScreen() {
  const { user, signOut } = useAuth();
  const date = todayIso();
  const { data, isLoading, isRefetching, refetch, error } = useDaySummary(date);
  const removeLog = useDeleteFoodLog();

  const progress = data?.progress ?? null;
  const targets = data?.targets ?? null;
  const summary = data?.summary ?? null;

  const barRatio = useMemo(() => {
    if (!progress || progress.upperBound <= 0) return 0;
    return Math.min(1, progress.consumedCalories / progress.upperBound);
  }, [progress]);

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { void refetch(); }} tintColor="#2f7dff" />}
      data={data?.logs ?? []}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>Сегодня</Text>
              <Text style={styles.date}>{date}</Text>
            </View>
            <Pressable onPress={signOut} hitSlop={8}>
              <Ionicons name="log-out-outline" size={22} color="#6b7887" />
            </Pressable>
          </View>

          {error && <Text style={styles.error}>Не удалось загрузить день</Text>}

          <View style={styles.card}>
            <Text style={styles.cardLabel}>Съедено</Text>
            <Text style={styles.bigNumber}>
              {Math.round(summary?.totalCalories ?? 0)}
              <Text style={styles.unit}> ккал</Text>
            </Text>

            {targets && progress ? (
              <>
                <Text style={styles.corridor}>
                  коридор {targets.lowerBound}–{targets.upperBound} ккал · цель {targets.targetCalories}
                </Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${barRatio * 100}%` },
                      progress.withinBounds ? styles.barOk : styles.barOver,
                    ]}
                  />
                </View>
                <Text style={styles.hint}>
                  {progress.withinBounds
                    ? `В коридоре. До цели ${Math.max(0, progress.remainingToTarget)} ккал`
                    : progress.overUpper > 0
                      ? `Выше коридора на ${progress.overUpper} ккал`
                      : `Ниже коридора на ${Math.max(0, progress.remainingToTarget)} ккал`}
                </Text>
              </>
            ) : (
              <Text style={styles.hint}>Заполни цели на вкладке «Цели», чтобы видеть коридор.</Text>
            )}

            <View style={styles.macroRow}>
              <Macro label="Б" value={summary?.totalProtein ?? 0} />
              <Macro label="Ж" value={summary?.totalFat ?? 0} />
              <Macro label="У" value={summary?.totalCarbs ?? 0} />
              {(summary?.totalAlcohol ?? 0) > 0 && <Macro label="Алк" value={summary!.totalAlcohol} />}
            </View>
          </View>

          <Text style={styles.sectionTitle}>Приёмы пищи</Text>
          {(data?.logs.length ?? 0) === 0 && (
            <Text style={styles.hint}>Пока пусто. Добавь еду на вкладке «Добавить».</Text>
          )}
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.logRow}>
          <View style={styles.logMain}>
            <Text style={styles.logName}>{item.name}</Text>
            <Text style={styles.logMeta}>
              {MEAL_LABELS[item.mealType] ?? item.mealType}
              {item.gramsLogged ? ` · ${Math.round(item.gramsLogged)} г` : ""}
              {item.alcoholGrams ? ` · алк ${item.alcoholGrams} г` : ""}
            </Text>
          </View>
          <Text style={styles.logCalories}>{Math.round(item.calories ?? 0)}</Text>
          <Pressable onPress={() => removeLog.mutate(item.id)} hitSlop={8}>
            <Ionicons name="close-circle-outline" size={20} color="#6b7887" />
          </Pressable>
        </View>
      )}
      ListFooterComponent={<Text style={styles.footer}>{user?.email ?? ""}</Text>}
    />
  );
}

function Macro({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.macro}>
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>{Math.round(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0b0f14" },
  content: { padding: 16, paddingBottom: 40 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0b0f14" },
  header: { gap: 12 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 26, fontWeight: "700", color: "#f4f6f8" },
  date: { fontSize: 13, color: "#6b7887" },
  card: { backgroundColor: "#131a22", borderRadius: 16, padding: 16, gap: 8 },
  cardLabel: { fontSize: 12, color: "#8b98a5", textTransform: "uppercase", letterSpacing: 0.5 },
  bigNumber: { fontSize: 34, fontWeight: "700", color: "#f4f6f8" },
  unit: { fontSize: 14, fontWeight: "400", color: "#8b98a5" },
  corridor: { fontSize: 13, color: "#8b98a5" },
  barTrack: { height: 8, backgroundColor: "#1b242e", borderRadius: 4, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4 },
  barOk: { backgroundColor: "#34c759" },
  barOver: { backgroundColor: "#ff9f0a" },
  hint: { fontSize: 12, color: "#6b7887" },
  macroRow: { flexDirection: "row", gap: 16, marginTop: 4 },
  macro: { alignItems: "center" },
  macroLabel: { fontSize: 11, color: "#6b7887" },
  macroValue: { fontSize: 16, fontWeight: "600", color: "#f4f6f8" },
  sectionTitle: { fontSize: 15, fontWeight: "600", color: "#f4f6f8", marginTop: 8 },
  logRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#131a22",
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  logMain: { flex: 1, gap: 2 },
  logName: { color: "#f4f6f8", fontSize: 15 },
  logMeta: { color: "#6b7887", fontSize: 12 },
  logCalories: { color: "#f4f6f8", fontWeight: "600", fontSize: 15 },
  error: { color: "#ff6b6b", fontSize: 13 },
  footer: { color: "#3d4a57", fontSize: 11, textAlign: "center", marginTop: 16 },
});
