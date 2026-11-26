import { useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { isCalendarDay, localCalendarDay } from "@fuel/shared";
import { meals, nextDay, type Meal } from "./mobile-state";
import { describeApiError } from "./api";

export const colors = { bg: "#101317", card: "#1a1f25", field: "#11161b", border: "#444d55", text: "#f4f4f1",
  muted: "#b8c0c6", accent: "#ffc46b", ink: "#241908", error: "#ffaaa6" };
export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: "700", color: colors.text },
  heading: { fontSize: 18, fontWeight: "600", color: colors.text },
  text: { color: colors.text, fontSize: 16 },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  error: { color: colors.error, fontSize: 14 },
  card: { padding: 16, gap: 10, backgroundColor: colors.card, borderRadius: 14 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  field: { color: colors.text, backgroundColor: colors.field, borderColor: colors.border, borderWidth: 1,
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, minHeight: 46, fontSize: 16 },
  button: { minHeight: 46, paddingHorizontal: 14, paddingVertical: 10, alignItems: "center", justifyContent: "center",
    borderRadius: 10, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
  primary: { backgroundColor: colors.accent, borderColor: colors.accent },
  chosen: { borderColor: colors.accent },
  buttonText: { fontWeight: "600", color: colors.text, textAlign: "center" },
  primaryText: { color: colors.ink },
  busy: { opacity: 0.55 },
});

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <Text accessibilityRole="header" style={s.title}>{title}</Text>{children}
  </ScrollView>;
}

export function Button({ label, onPress, disabled, primary, selected }: {
  label: string; onPress: () => void; disabled?: boolean; primary?: boolean; selected?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected }}
    style={({ pressed }) => [s.button, primary && s.primary, selected && s.chosen, (disabled || pressed) && s.busy]}
    disabled={disabled} onPress={onPress}>
    <Text style={[s.buttonText, primary && s.primaryText]}>{label}</Text>
  </Pressable>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={{ gap: 4 }}><Text style={s.hint}>{label}</Text>
    <TextInput style={s.field} accessibilityLabel={label} placeholderTextColor={colors.muted} {...props} />
  </View>;
}

export function Feedback({ message }: { message: string | null }) {
  return message ? <Text accessibilityLiveRegion="polite" style={s.hint}>{message}</Text> : null;
}

export function QueryState({ loading, error, retry }: { loading?: boolean; error: unknown; retry: () => void }) {
  if (loading) return <ActivityIndicator accessibilityLabel="Загрузка" color={colors.accent} />;
  if (!error) return null;
  return <View style={s.card}><Text accessibilityRole="alert" style={s.error}>{describeApiError(error)}</Text>
    <Button label="Повторить" onPress={retry} /></View>;
}

export function MealPicker({ value, onChange }: { value: Meal; onChange: (value: Meal) => void }) {
  return <View style={{ gap: 4 }}><Text style={s.hint}>Приём пищи</Text><View style={s.row}>
    {(Object.keys(meals) as Meal[]).map(key => <Button key={key} label={meals[key]} selected={key === value} onPress={() => onChange(key)} />)}
  </View></View>;
}

export function DayPicker({ day, onChange }: { day: string; onChange: (day: string) => void }) {
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState(day);
  const today = localCalendarDay();
  return <View style={{ gap: 6 }}>
    <Text style={s.text}>{day === today ? "Сегодня · " : ""}{day}</Text>
    <View style={s.row}><Button label="Пред. день" disabled={day <= "0001-01-01"} onPress={() => { setTyping(false); onChange(nextDay(day, -1)); }} />
      <Button label="След. день" onPress={() => { setTyping(false); onChange(nextDay(day, 1)); }} disabled={day >= today} />
      <Button label="Выбрать дату" onPress={() => { setDraft(day); setTyping(!typing); }} /></View>
    {typing && <View style={{ gap: 6 }}><Field label="Дата в формате ГГГГ-ММ-ДД" autoCapitalize="none" maxLength={10} value={draft} onChangeText={setDraft} />
      <View style={s.row}><Button label="Применить" disabled={!isCalendarDay(draft) || draft > today} onPress={() => { onChange(draft); setTyping(false); }} />
      <Button label="Сегодня" onPress={() => { onChange(today); setTyping(false); }} /></View></View>}
  </View>;
}
