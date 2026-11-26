import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { describeApiError } from "@/lib/api";
import {
  useProfile,
  useAddWeight,
  useGoals,
  useSaveGoals,
  useWeightLog,
} from "@/lib/queries";

import { useFocusEffect } from "expo-router";
import { localCalendarDay, isCalendarDay } from "@fuel/shared";
import { Button, Feedback, QueryState } from "@/lib/ui";
import { decimal, profileDraft, type ProfileInput } from "@/lib/mobile-state";

const ACTIVITIES: { value: ProfileInput["activityLevel"]; label: string }[] = [
  { value: "SEDENTARY", label: "Сидячий" },
  { value: "LIGHT", label: "Слабый" },
  { value: "MODERATE", label: "Средний" },
  { value: "VERY_ACTIVE", label: "Высокий" },
  { value: "EXTRA", label: "Очень высокий" },
];

const GOALS: { value: ProfileInput["goalType"]; label: string }[] = [
  { value: "LOSE", label: "Похудение" },
  { value: "MAINTAIN", label: "Поддержание" },
  { value: "GAIN", label: "Набор" },
];

function ProfileEditor({ stored, done }: { stored: ProfileInput | null; done: () => void }) {
  const [draft, setDraft] = useState(() => profileDraft(stored));
  const [message, setMessage] = useState<string | null>(null);
  const saveGoals = useSaveGoals();
  async function saveProfile() {
    const { sex, birthDate, activityLevel, goalType } = draft;
    const heightCm = decimal(draft.heightCm), goalRateKgPerWeek = decimal(draft.goalRateKgPerWeek);
    if (!sex || !activityLevel || !goalType || !isCalendarDay(birthDate) || birthDate > localCalendarDay() ||
      !Number.isFinite(heightCm) || heightCm < 50 || heightCm > 260 || !Number.isFinite(goalRateKgPerWeek) || goalRateKgPerWeek > 2) {
      setMessage("Проверьте дату, рост (50–260 см), темп (0–2 кг/нед.) и выбранные параметры."); return;
    }
    try { await saveGoals.mutateAsync({ sex, birthDate, heightCm, activityLevel, goalType, goalRateKgPerWeek }); done(); }
    catch (error) { setMessage(describeApiError(error)); }
  }
  return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Профиль</Text>

        <Text style={styles.label}>Пол</Text>
        <View style={styles.row}>
          {(["MALE", "FEMALE"] as const).map((value) => (
            <Pressable accessibilityRole="button"
              key={value}
              style={[styles.chip, draft.sex === value && styles.chipActive]}
              onPress={() => setDraft({ ...draft, sex: value })}
            >
              <Text style={[styles.chipText, draft.sex === value && styles.chipTextActive]}>
                {value === "MALE" ? "Мужской" : "Женский"}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Дата рождения (ГГГГ-ММ-ДД)</Text>
        <TextInput accessibilityLabel="Дата рождения" style={styles.input} value={draft.birthDate} onChangeText={text => setDraft({ ...draft, birthDate: text })} />

        <Text style={styles.label}>Рост, см</Text>
        <TextInput style={styles.input} keyboardType="numeric" accessibilityLabel="Рост в сантиметрах" value={draft.heightCm} onChangeText={text => setDraft({ ...draft, heightCm: text })} />

        <Text style={styles.label}>Активность</Text>
        <View style={styles.row}>
          {ACTIVITIES.map((activity) => (
            <Pressable accessibilityRole="button"
              key={activity.value}
              style={[styles.chip, draft.activityLevel === activity.value && styles.chipActive]}
              onPress={() => setDraft({ ...draft, activityLevel: activity.value })}
            >
              <Text style={[styles.chipText, draft.activityLevel === activity.value && styles.chipTextActive]}>
                {activity.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Цель</Text>
        <View style={styles.row}>
          {GOALS.map((goal) => (
            <Pressable accessibilityRole="button"
              key={goal.value}
              style={[styles.chip, draft.goalType === goal.value && styles.chipActive]}
              onPress={() => setDraft({ ...draft, goalType: goal.value })}
            >
              <Text style={[styles.chipText, draft.goalType === goal.value && styles.chipTextActive]}>
                {goal.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Темп, кг/нед</Text>
        <TextInput style={styles.input} keyboardType="numeric" accessibilityLabel="Темп изменения веса" value={draft.goalRateKgPerWeek} onChangeText={text => setDraft({ ...draft, goalRateKgPerWeek: text })} />

        <Pressable accessibilityRole="button" style={styles.button} onPress={saveProfile} disabled={saveGoals.isPending}>
          {saveGoals.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Сохранить цели</Text>}
        </Pressable>
      <Feedback message={message} /><Button label="Отмена" onPress={done} disabled={saveGoals.isPending} /></View>);
}

export default function GoalsScreen() {
  const { signOut } = useAuth();
  const goals = useGoals();
  const weightLogs = useWeightLog();
  const profile = useProfile();
  const addWeight = useAddWeight();
  const [editing, setEditing] = useState(false);
  const [weightKg, setWeightKg] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const { refetch } = profile;
  useFocusEffect(useCallback(() => { void refetch(); }, [refetch]));
  async function saveWeight() {
    setStatus(null);
    try {
      if (!(decimal(weightKg) >= 20 && decimal(weightKg) <= 500)) { setStatus("Введите вес от 20 до 500 кг."); return; }
      await addWeight.mutateAsync({ date: localCalendarDay(), weightKg: decimal(weightKg) });
      setWeightKg("");
      setStatus("Вес записан");
    } catch (error) {
      setStatus(describeApiError(error));
    }
  }

  const targets = goals.data?.targets ?? null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Цели</Text>

      <QueryState loading={goals.isLoading} error={goals.error} retry={goals.refetch} />
      {targets ? (
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Дневной коридор</Text>
          <Text style={styles.big}>
            {targets.lowerBound}–{targets.upperBound}
            <Text style={styles.unit}> ккал</Text>
          </Text>
          <Text style={styles.hint}>
            В покое {targets.bmr} ккал · С учётом активности {targets.tdee} ккал · Цель {targets.targetCalories} ккал
          </Text>
          <Text style={styles.hint}>
            Б {targets.proteinGrams} г · Ж {targets.fatGrams} г · У {targets.carbsGrams} г
          </Text>
        </View>
      ) : goals.isSuccess && (
        <Text style={styles.hint}>Заполни профиль и добавь вес, чтобы рассчитать коридор.</Text>
      )}

      <QueryState loading={profile.isLoading} error={profile.error} retry={profile.refetch} />
      {profile.isSuccess && (editing ? <ProfileEditor stored={profile.data} done={() => setEditing(false)} /> :
        <View style={styles.card}><Text style={styles.cardTitle}>Профиль</Text>
        <Text style={styles.hint}>{profile.data ? [profile.data.sex === "MALE" ? "Мужской" : "Женский",
          profile.data.birthDate.slice(0, 10), profile.data.heightCm + " см",
          ACTIVITIES.find(a => a.value === profile.data?.activityLevel)?.label, GOALS.find(g => g.value === profile.data?.goalType)?.label,
          profile.data.goalRateKgPerWeek + " кг/нед."].join(" · ") : "Профиль пока пуст."}</Text>
        <Button disabled={profile.isFetching} label={profile.data ? "Изменить профиль" : "Заполнить профиль"} onPress={() => setEditing(true)} /></View>)}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Вес</Text>
        <TextInput style={styles.input} keyboardType="numeric" accessibilityLabel="Вес в килограммах" value={weightKg} onChangeText={setWeightKg} />
        <Pressable accessibilityRole="button" style={styles.button} onPress={saveWeight} disabled={addWeight.isPending}>
          {addWeight.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Записать вес</Text>}
        </Pressable>

        <QueryState loading={weightLogs.isLoading} error={weightLogs.error} retry={weightLogs.refetch} />
        {weightLogs.data?.length === 0 && <Text style={styles.hint}>Измерений пока нет.</Text>}
        {(weightLogs.data ?? []).slice(0, 8).map((entry) => (
          <View key={entry.id} style={styles.weightRow}>
            <Text style={styles.hint}>{entry.date.slice(0, 10)}</Text>
            <Text style={styles.weightValue}>{entry.weightKg} кг</Text>
          </View>
        ))}
      </View>

      {status && <Text accessibilityLiveRegion="polite" style={styles.status}>{status}</Text>}

      <Pressable accessibilityRole="button" style={styles.linkButton} onPress={() => { void signOut().catch(e => setStatus(describeApiError(e))); }}>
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
  chip: { minHeight: 44, justifyContent: "center", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: "#0f151c" },
  chipActive: { backgroundColor: "#805015" },
  chipText: { color: "#8b98a5", fontSize: 13 },
  chipTextActive: { color: "#fff", fontWeight: "600" },
  button: { backgroundColor: "#805015", borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 15 },
  hint: { color: "#abb6c2", fontSize: 12 },
  status: { color: "#8b98a5", fontSize: 13 },
  weightRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  weightValue: { color: "#f4f6f8", fontSize: 14, fontWeight: "600" },
  linkButton: { minHeight: 46, alignItems: "center", paddingVertical: 12 },
  linkText: { color: "#abb6c2", fontSize: 13 },
});
