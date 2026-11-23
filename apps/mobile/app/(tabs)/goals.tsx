import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { describeApiError } from "@/lib/api";
import {
  todayIso,
  useAddWeight,
  useGoals,
  useSaveGoals,
  useWeightLog,
  type ProfileInput,
} from "@/lib/queries";

const ACTIVITIES: Array<{ value: ProfileInput["activityLevel"]; label: string }> = [
  { value: "SEDENTARY", label: "Сидячий" },
  { value: "LIGHT", label: "Слабый" },
  { value: "MODERATE", label: "Средний" },
  { value: "VERY_ACTIVE", label: "Высокий" },
  { value: "EXTRA", label: "Очень высокий" },
];

const GOALS: Array<{ value: ProfileInput["goalType"]; label: string }> = [
  { value: "LOSE", label: "Похудение" },
  { value: "MAINTAIN", label: "Поддержание" },
  { value: "GAIN", label: "Набор" },
];

export default function GoalsScreen() {
  const { signOut } = useAuth();
  const goals = useGoals();
  const weightLogs = useWeightLog();
  const saveGoals = useSaveGoals();
  const addWeight = useAddWeight();

  const [sex, setSex] = useState<ProfileInput["sex"]>("MALE");
  const [birthDate, setBirthDate] = useState("1996-01-01");
  const [heightCm, setHeightCm] = useState("180");
  const [activityLevel, setActivityLevel] = useState<ProfileInput["activityLevel"]>("MODERATE");
  const [goalType, setGoalType] = useState<ProfileInput["goalType"]>("LOSE");
  const [goalRate, setGoalRate] = useState("0.5");
  const [weightKg, setWeightKg] = useState("80");
  const [status, setStatus] = useState<string | null>(null);

  async function saveProfile() {
    setStatus(null);
    try {
      await saveGoals.mutateAsync({
        sex,
        birthDate,
        heightCm: Number(heightCm),
        activityLevel,
        goalType,
        goalRateKgPerWeek: Number(goalRate),
      });
      setStatus("Цели сохранены");
    } catch (error) {
      setStatus(describeApiError(error));
    }
  }

  async function saveWeight() {
    setStatus(null);
    try {
      await addWeight.mutateAsync({ date: todayIso(), weightKg: Number(weightKg) });
      setStatus("Вес записан");
    } catch (error) {
      setStatus(describeApiError(error));
    }
  }

  const targets = goals.data ?? null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Цели</Text>

      {targets ? (
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Дневной коридор</Text>
          <Text style={styles.big}>
            {targets.lowerBound}–{targets.upperBound}
            <Text style={styles.unit}> ккал</Text>
          </Text>
          <Text style={styles.hint}>
            BMR {targets.bmr} · TDEE {targets.tdee} · цель {targets.targetCalories}
          </Text>
          <Text style={styles.hint}>
            Б {targets.proteinGrams} г · Ж {targets.fatGrams} г · У {targets.carbsGrams} г
          </Text>
        </View>
      ) : (
        <Text style={styles.hint}>Заполни профиль и добавь вес, чтобы рассчитать коридор.</Text>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Профиль</Text>

        <Text style={styles.label}>Пол</Text>
        <View style={styles.row}>
          {(["MALE", "FEMALE"] as const).map((value) => (
            <Pressable
              key={value}
              style={[styles.chip, sex === value && styles.chipActive]}
              onPress={() => setSex(value)}
            >
              <Text style={[styles.chipText, sex === value && styles.chipTextActive]}>
                {value === "MALE" ? "Мужской" : "Женский"}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Дата рождения (ГГГГ-ММ-ДД)</Text>
        <TextInput style={styles.input} value={birthDate} onChangeText={setBirthDate} />

        <Text style={styles.label}>Рост, см</Text>
        <TextInput style={styles.input} keyboardType="numeric" value={heightCm} onChangeText={setHeightCm} />

        <Text style={styles.label}>Активность</Text>
        <View style={styles.row}>
          {ACTIVITIES.map((activity) => (
            <Pressable
              key={activity.value}
              style={[styles.chip, activityLevel === activity.value && styles.chipActive]}
              onPress={() => setActivityLevel(activity.value)}
            >
              <Text style={[styles.chipText, activityLevel === activity.value && styles.chipTextActive]}>
                {activity.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Цель</Text>
        <View style={styles.row}>
          {GOALS.map((goal) => (
            <Pressable
              key={goal.value}
              style={[styles.chip, goalType === goal.value && styles.chipActive]}
              onPress={() => setGoalType(goal.value)}
            >
              <Text style={[styles.chipText, goalType === goal.value && styles.chipTextActive]}>
                {goal.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Темп, кг/нед</Text>
        <TextInput style={styles.input} keyboardType="numeric" value={goalRate} onChangeText={setGoalRate} />

        <Pressable style={styles.button} onPress={saveProfile} disabled={saveGoals.isPending}>
          {saveGoals.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Сохранить цели</Text>}
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Вес</Text>
        <TextInput style={styles.input} keyboardType="numeric" value={weightKg} onChangeText={setWeightKg} />
        <Pressable style={styles.button} onPress={saveWeight} disabled={addWeight.isPending}>
          {addWeight.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Записать вес</Text>}
        </Pressable>

        {(weightLogs.data ?? []).slice(0, 8).map((entry) => (
          <View key={entry.id} style={styles.weightRow}>
            <Text style={styles.hint}>{entry.date.slice(0, 10)}</Text>
            <Text style={styles.weightValue}>{entry.weightKg} кг</Text>
          </View>
        ))}
      </View>

      {status && <Text style={styles.status}>{status}</Text>}

      <Pressable style={styles.linkButton} onPress={signOut}>
        <Text style={styles.linkText}>Выйти из аккаунта</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0b0f14" },
  content: { padding: 16, paddingBottom: 48, gap: 12 },
  title: { fontSize: 26, fontWeight: "700", color: "#f4f6f8" },
  card: { backgroundColor: "#131a22", borderRadius: 16, padding: 16, gap: 8 },
  cardLabel: { fontSize: 12, color: "#8b98a5", textTransform: "uppercase", letterSpacing: 0.5 },
  cardTitle: { fontSize: 16, fontWeight: "600", color: "#f4f6f8" },
  big: { fontSize: 30, fontWeight: "700", color: "#f4f6f8" },
  unit: { fontSize: 14, fontWeight: "400", color: "#8b98a5" },
  label: { fontSize: 12, color: "#8b98a5", marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: "#26313d",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#f4f6f8",
    backgroundColor: "#0f151c",
  },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: "#0f151c" },
  chipActive: { backgroundColor: "#2f7dff" },
  chipText: { color: "#8b98a5", fontSize: 13 },
  chipTextActive: { color: "#fff", fontWeight: "600" },
  button: { backgroundColor: "#2f7dff", borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 15 },
  hint: { color: "#6b7887", fontSize: 12 },
  status: { color: "#8b98a5", fontSize: 13 },
  weightRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  weightValue: { color: "#f4f6f8", fontSize: 14, fontWeight: "600" },
  linkButton: { alignItems: "center", paddingVertical: 12 },
  linkText: { color: "#6b7887", fontSize: 13 },
});
