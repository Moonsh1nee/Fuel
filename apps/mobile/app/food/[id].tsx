import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { scaleMacrosByGrams } from "@fuel/shared";
import { api, describeApiError, unwrap, type ApiEnvelope } from "@/lib/api";
import { todayIso, useAddFoodLog } from "@/lib/queries";

interface CustomFood {
  id: string;
  name: string;
  caloriesPer100g: number | null;
  proteinPer100g: number | null;
  carbsPer100g: number | null;
  fatPer100g: number | null;
  alcoholPer100g: number | null;
  components: Array<{ id: string; name: string; grams: number }>;
}

/** Opened by the QR deep link `fuel://food/:id`. */
export default function FoodScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const addLog = useAddFoodLog();
  const [grams, setGrams] = useState("100");
  const [status, setStatus] = useState<string | null>(null);

  const food = useQuery({
    queryKey: ["custom-food", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const response = await api.get<ApiEnvelope<CustomFood>>(`/custom-foods/${id}`);
      return unwrap(response.data);
    },
  });

  if (food.isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator />
      </View>
    );
  }

  if (food.error || !food.data) {
    return (
      <View style={styles.centered}>
        <Text style={styles.hint}>{describeApiError(food.error)}</Text>
      </View>
    );
  }

  const data = food.data;
  const scaled = scaleMacrosByGrams(
    {
      caloriesPer100g: data.caloriesPer100g,
      proteinPer100g: data.proteinPer100g,
      carbsPer100g: data.carbsPer100g,
      fatPer100g: data.fatPer100g,
      alcoholPer100g: data.alcoholPer100g,
    },
    Number(grams) || 0,
  );

  async function add() {
    setStatus(null);
    try {
      await addLog.mutateAsync({
        date: todayIso(),
        mealType: "SNACK",
        name: data.name,
        gramsLogged: Number(grams) || 0,
        calories: scaled.calories ?? undefined,
        protein: scaled.protein ?? undefined,
        carbs: scaled.carbs ?? undefined,
        fat: scaled.fat ?? undefined,
        alcoholGrams: scaled.alcohol ?? undefined,
      });
      setStatus("Добавлено в день");
    } catch (error) {
      setStatus(describeApiError(error));
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{data.name}</Text>
      <Text style={styles.hint}>
        {data.components.map((c) => `${c.name} (${c.grams} г)`).join(" + ")}
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Граммы</Text>
        <TextInput style={styles.input} keyboardType="numeric" value={grams} onChangeText={setGrams} />
        <View style={styles.row}>
          <Metric label="ккал" value={scaled.calories ?? 0} />
          <Metric label="Б" value={scaled.protein ?? 0} />
          <Metric label="Ж" value={scaled.fat ?? 0} />
          <Metric label="У" value={scaled.carbs ?? 0} />
          {(scaled.alcohol ?? 0) > 0 && <Metric label="Алк" value={scaled.alcohol ?? 0} />}
        </View>
      </View>

      {status && <Text style={styles.hint}>{status}</Text>}

      <Pressable style={styles.button} onPress={add} disabled={addLog.isPending}>
        {addLog.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Добавить в день</Text>}
      </Pressable>

      <Pressable style={styles.link} onPress={() => router.replace("/(tabs)")}>
        <Text style={styles.linkText}>К дневнику</Text>
      </Pressable>
    </ScrollView>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{Math.round(value)}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0b0f14" },
  content: { padding: 16, paddingTop: 56, gap: 12 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0b0f14" },
  title: { fontSize: 26, fontWeight: "700", color: "#f4f6f8" },
  hint: { color: "#6b7887", fontSize: 12, lineHeight: 17 },
  card: { backgroundColor: "#131a22", borderRadius: 16, padding: 16, gap: 10 },
  label: { color: "#8b98a5", fontSize: 12 },
  input: {
    borderWidth: 1,
    borderColor: "#26313d",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#f4f6f8",
    backgroundColor: "#0f151c",
  },
  row: { flexDirection: "row", gap: 18 },
  metric: { alignItems: "center" },
  metricValue: { color: "#f4f6f8", fontSize: 18, fontWeight: "600" },
  metricLabel: { color: "#6b7887", fontSize: 11 },
  button: { backgroundColor: "#2f7dff", borderRadius: 12, paddingVertical: 15, alignItems: "center" },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  link: { alignItems: "center", paddingVertical: 10 },
  linkText: { color: "#6b7887", fontSize: 13 },
});
