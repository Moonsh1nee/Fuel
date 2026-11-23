import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { scaleMacrosByGrams, searchReferenceFoods, type MacrosPer100g, type ReferenceFood } from "@fuel/shared";
import { describeApiError } from "@/lib/api";
import type { NormalizedFood } from "@/lib/api";
import { todayIso, useAddFoodLog, useBarcodeLookup, useFoodSearch } from "@/lib/queries";

const MEALS: Array<{ value: string; label: string }> = [
  { value: "BREAKFAST", label: "Завтрак" },
  { value: "LUNCH", label: "Обед" },
  { value: "DINNER", label: "Ужин" },
  { value: "SNACK", label: "Перекус" },
];

export default function AddScreen() {
  const [mealType, setMealType] = useState("BREAKFAST");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<NormalizedFood | null>(null);
  const [grams, setGrams] = useState("100");
  const [manualName, setManualName] = useState("");
  const [manualCalories, setManualCalories] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const search = useFoodSearch(query);
  const addLog = useAddFoodLog();

  // Everyday staples come from the built-in table: no network, instant, and
  // far better coverage for generic dishes than Open Food Facts.
  const referenceMatches = useMemo(() => searchReferenceFoods(query, 6), [query]);

  function pickReference(food: ReferenceFood) {
    setSelected({
      barcode: null,
      name: food.name,
      caloriesPer100g: food.caloriesPer100g,
      proteinPer100g: food.proteinPer100g,
      carbsPer100g: food.carbsPer100g,
      fatPer100g: food.fatPer100g,
      alcoholPer100g: food.alcoholPer100g ?? null,
    });
    setQuery(food.name);
    setStatus(null);
  }

  const per100g: MacrosPer100g | null = selected
    ? {
        caloriesPer100g: selected.caloriesPer100g,
        proteinPer100g: selected.proteinPer100g,
        carbsPer100g: selected.carbsPer100g,
        fatPer100g: selected.fatPer100g,
        alcoholPer100g: selected.alcoholPer100g ?? null,
      }
    : null;

  const scaled = useMemo(
    () => (per100g ? scaleMacrosByGrams(per100g, Number(grams) || 0) : null),
    [per100g, grams],
  );

  function pick(food: NormalizedFood) {
    setSelected(food);
    setQuery(food.name);
    setStatus(null);
  }

  async function submit() {
    setStatus(null);
    try {
      if (selected && scaled) {
        await addLog.mutateAsync({
          date: todayIso(),
          mealType,
          name: selected.name,
          gramsLogged: Number(grams) || 0,
          calories: scaled.calories ?? undefined,
          protein: scaled.protein ?? undefined,
          carbs: scaled.carbs ?? undefined,
          fat: scaled.fat ?? undefined,
          alcoholGrams: scaled.alcohol ?? undefined,
        });
        setStatus(`Добавлено: ${selected.name}`);
        setSelected(null);
        setQuery("");
        setGrams("100");
        return;
      }

      if (!manualName.trim()) {
        setStatus("Выбери продукт или введи название вручную");
        return;
      }

      await addLog.mutateAsync({
        date: todayIso(),
        mealType,
        name: manualName.trim(),
        calories: manualCalories ? Number(manualCalories) : undefined,
      });
      setStatus(`Добавлено: ${manualName.trim()}`);
      setManualName("");
      setManualCalories("");
    } catch (error) {
      setStatus(describeApiError(error));
    }
  }

  if (scannerOpen) {
    return (
      <View style={styles.scannerWrap}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128"] }}
            onBarcodeScanned={({ data }) => {
              setScannerOpen(false);
              setQuery(data);
            }}
          />
        ) : (
          <View style={styles.centered}>
            <Text style={styles.hint}>Нужен доступ к камере</Text>
            <Pressable style={styles.button} onPress={requestPermission}>
              <Text style={styles.buttonText}>Разрешить</Text>
            </Pressable>
          </View>
        )}
        <Pressable style={styles.scannerClose} onPress={() => setScannerOpen(false)}>
          <Ionicons name="close" size={28} color="#fff" />
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Добавить еду</Text>

      <View style={styles.mealRow}>
        {MEALS.map((meal) => (
          <Pressable
            key={meal.value}
            style={[styles.chip, mealType === meal.value && styles.chipActive]}
            onPress={() => setMealType(meal.value)}
          >
            <Text style={[styles.chipText, mealType === meal.value && styles.chipTextActive]}>
              {meal.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.searchRow}>
        <TextInput
          style={[styles.input, styles.searchInput]}
          placeholder="Поиск продукта (Open Food Facts)"
          placeholderTextColor="#5a6673"
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            setSelected(null);
          }}
        />
        <Pressable style={styles.iconButton} onPress={() => setScannerOpen(true)}>
          <Ionicons name="barcode-outline" size={22} color="#f4f6f8" />
        </Pressable>
      </View>

      {search.isFetching && <ActivityIndicator style={{ marginVertical: 8 }} />}

      {!selected && referenceMatches.length > 0 && (
        <View style={styles.results}>
          <Text style={styles.groupTitle}>База продуктов</Text>
          <FlatList
            data={referenceMatches}
            scrollEnabled={false}
            keyExtractor={(item) => item.name}
            renderItem={({ item }) => (
              <Pressable style={styles.resultRow} onPress={() => pickReference(item)}>
                <Text style={styles.resultName}>{item.name}</Text>
                <Text style={styles.resultMeta}>
                  {item.caloriesPer100g} ккал / 100 г · Б {item.proteinPer100g} · Ж {item.fatPer100g} · У{" "}
                  {item.carbsPer100g}
                </Text>
              </Pressable>
            )}
          />
        </View>
      )}

      {!selected && (search.data?.length ?? 0) > 0 && (
        <View style={styles.results}>
          <FlatList
            data={search.data}
            scrollEnabled={false}
            keyExtractor={(item, index) => `${item.barcode ?? item.name}-${index}`}
            renderItem={({ item }) => (
              <Pressable style={styles.resultRow} onPress={() => pick(item)}>
                <Text style={styles.resultName}>{item.name}</Text>
                <Text style={styles.resultMeta}>
                  {item.caloriesPer100g ?? "?"} ккал / 100 г
                  {item.alcoholPer100g ? ` · алк ${item.alcoholPer100g} г` : ""}
                </Text>
              </Pressable>
            )}
          />
        </View>
      )}

      {selected ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{selected.name}</Text>
          <Text style={styles.hint}>Сколько грамм съедено?</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={grams}
            onChangeText={setGrams}
          />
          <View style={styles.previewRow}>
            <Preview label="ккал" value={scaled?.calories ?? 0} />
            <Preview label="Б" value={scaled?.protein ?? 0} />
            <Preview label="Ж" value={scaled?.fat ?? 0} />
            <Preview label="У" value={scaled?.carbs ?? 0} />
            {(scaled?.alcohol ?? 0) > 0 && <Preview label="Алк" value={scaled!.alcohol!} />}
          </View>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Вручную</Text>
          <TextInput
            style={styles.input}
            placeholder="Название блюда"
            placeholderTextColor="#5a6673"
            value={manualName}
            onChangeText={setManualName}
          />
          <TextInput
            style={styles.input}
            placeholder="Калории, ккал"
            placeholderTextColor="#5a6673"
            keyboardType="numeric"
            value={manualCalories}
            onChangeText={setManualCalories}
          />
        </View>
      )}

      {status && <Text style={styles.status}>{status}</Text>}

      <Pressable
        style={[styles.button, addLog.isPending && styles.buttonDisabled]}
        onPress={submit}
        disabled={addLog.isPending}
      >
        {addLog.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Добавить</Text>}
      </Pressable>
    </ScrollView>
  );
}

function Preview({ label, value }: { label: string; value: number | null }) {
  return (
    <View style={styles.preview}>
      <Text style={styles.previewValue}>{Math.round(value ?? 0)}</Text>
      <Text style={styles.previewLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0b0f14" },
  content: { padding: 16, paddingBottom: 48, gap: 12 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: "#0b0f14" },
  title: { fontSize: 26, fontWeight: "700", color: "#f4f6f8" },
  mealRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: "#131a22" },
  chipActive: { backgroundColor: "#2f7dff" },
  chipText: { color: "#8b98a5", fontSize: 13 },
  chipTextActive: { color: "#fff", fontWeight: "600" },
  searchRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  searchInput: { flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: "#26313d",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#f4f6f8",
    backgroundColor: "#131a22",
  },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: "#131a22",
    alignItems: "center",
    justifyContent: "center",
  },
  results: { backgroundColor: "#131a22", borderRadius: 12, overflow: "hidden" },
  groupTitle: { color: "#6b7887", fontSize: 11, paddingHorizontal: 12, paddingTop: 8, textTransform: "uppercase" },
  resultRow: { padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#1b242e" },
  resultName: { color: "#f4f6f8", fontSize: 15 },
  resultMeta: { color: "#6b7887", fontSize: 12, marginTop: 2 },
  card: { backgroundColor: "#131a22", borderRadius: 16, padding: 16, gap: 10 },
  cardTitle: { color: "#f4f6f8", fontSize: 16, fontWeight: "600" },
  previewRow: { flexDirection: "row", gap: 16, marginTop: 4 },
  preview: { alignItems: "center" },
  previewValue: { color: "#f4f6f8", fontSize: 16, fontWeight: "600" },
  previewLabel: { color: "#6b7887", fontSize: 11 },
  button: {
    backgroundColor: "#2f7dff",
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 4,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  status: { color: "#8b98a5", fontSize: 13 },
  hint: { color: "#6b7887", fontSize: 12 },
  scannerWrap: { flex: 1, backgroundColor: "#000" },
  scannerClose: { position: "absolute", top: 48, right: 20, padding: 8 },
});
