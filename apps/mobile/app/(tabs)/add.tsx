import { useEffect, useRef, useState } from "react";
import { Linking, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useIsFocused } from "expo-router/react-navigation";
import { useRouter } from "expo-router";
import { searchReferenceFoods, type MacrosPer100g } from "@fuel/shared";
import { describeApiError } from "@/lib/api";
import { useDiaryDay } from "@/lib/day";
import { decimal, nutrientKeys, nutrientLabels, nutritionDraft, readFoodPortion, parseFuelLink, type Meal } from "@/lib/mobile-state";
import { useAddFoodLog, useBarcodeLookup, useFoodSearch } from "@/lib/queries";
import { Button, DayPicker, Feedback, Field, MealPicker, QueryState, Screen, s } from "@/lib/ui";

type Food = MacrosPer100g & { name: string };
export default function AddScreen() {
  const router = useRouter(), focused = useIsFocused();
  const { day, setDay } = useDiaryDay();
  const [meal, setMeal] = useState<Meal>("BREAKFAST");
  const [search, setSearch] = useState(""), [debounced, setDebounced] = useState("");
  const [barcode, setBarcode] = useState(""), [scanning, setScanning] = useState(false);
  const taken = useRef(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [chosen, setChosen] = useState<{ food: Food; source: string } | null>(null);
  const [grams, setGrams] = useState("100"), [name, setName] = useState("");
  const [manual, setManual] = useState(() => nutritionDraft(null));
  const [label, setLabel] = useState(() => nutritionDraft(null));
  const [editingLabel, setEditingLabel] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const off = useFoodSearch(chosen || barcode ? "" : debounced);
  const byCode = useBarcodeLookup(barcode);
  const add = useAddFoodLog();
  const refs = search.trim().length >= 2 ? searchReferenceFoods(search, 6) : [];
  function choose(food: Food, source: string) {
    setLabel(nutritionDraft(food)); setEditingLabel(false);
    setChosen({ food, source }); setBarcode(""); setSearch(""); setNotice(null); setGrams("100");
  }
  const scaled = readFoodPortion(chosen ? label : manual, chosen ? grams : null);
  const nutritionFields = (chosen ? label : manual);
  function editField(key: keyof MacrosPer100g, value: string) {
    const update = chosen ? setLabel : setManual;
    update(current => ({ ...current, [key]: value }));
  }
  const fields = nutrientKeys.map(key => <Field key={key} label={nutrientLabels[key]}
    keyboardType="decimal-pad" value={nutritionFields[key]} onChangeText={value => editField(key, value)} />);
  async function submit() {
    if (!chosen && !name.trim()) { setNotice("Укажите название блюда."); return; }
    if (!scaled) { setNotice(chosen ? "Проверьте вес порции и значения на 100 г." : "Проверьте значения за порцию. Калории указываются целым числом."); return; }
    try {
      await add.mutateAsync({ date: day, mealType: meal, name: chosen?.food.name ?? name.trim(),
        gramsLogged: chosen ? decimal(grams) : undefined, calories: scaled.calories ?? undefined,
        protein: scaled.protein ?? undefined, carbs: scaled.carbs ?? undefined, fat: scaled.fat ?? undefined,
        alcoholGrams: scaled.alcohol ?? undefined });
      setNotice("Добавлено в дневник за " + day + "."); setChosen(null); setName(""); setManual(nutritionDraft(null)); setSearch(""); setBarcode("");
    } catch (error) { setNotice(describeApiError(error)); }
  }
  function scanned(type: string, value: string) {
    if (taken.current) return;
    taken.current = true; setScanning(false); setNotice(null);
    if (type === "qr") {
      const path = parseFuelLink(value);
      if (path) router.push(path); else setNotice("Этот QR не содержит ссылку на рецепт или продукт Fuel.");
    } else {
      setChosen(null); setSearch(""); setBarcode(value.trim());
    }
  }
  if (scanning && focused) return <Screen title="Сканирование"><Text style={s.hint}>Наведите камеру на штрихкод упаковки или QR Fuel.</Text>
    {permission?.granted ? <CameraView style={{ height: 320 }} barcodeScannerSettings={{ barcodeTypes: ["qr", "ean13", "ean8", "upc_a", "upc_e", "code128"] }}
      onBarcodeScanned={({ type, data }) => scanned(type, data)} /> :
      <Button label={permission?.canAskAgain === false ? "Открыть настройки камеры" : "Разрешить доступ к камере"}
        onPress={() => { void (permission?.canAskAgain === false ? Linking.openSettings() : requestPermission()).catch(e => setNotice(describeApiError(e))); }} />}
    <Feedback message={notice} /><Button label="Закрыть сканер" onPress={() => setScanning(false)} /></Screen>;
  return <Screen title="Добавить еду"><DayPicker day={day} onChange={setDay} /><MealPicker value={meal} onChange={setMeal} />
    <View style={s.card}><Field label="Найти продукт" value={search} onChangeText={text => { setSearch(text); setBarcode(""); setChosen(null); }} />
      <Button label="Сканировать штрихкод или QR Fuel" onPress={() => { taken.current = false; setScanning(true); }} /></View>
    {!!barcode && <View style={s.card}><Text style={s.heading}>Штрихкод {barcode}</Text><Text style={s.hint}>Open Food Facts</Text>
      <QueryState loading={byCode.isLoading} error={byCode.error} retry={byCode.refetch} />
      {byCode.data && <Button label={byCode.data.name} onPress={() => choose(byCode.data!, "Open Food Facts")} />}</View>}
    {!chosen && !!refs.length && <View style={s.card}><Text style={s.heading}>Встроенный справочник</Text>
      {refs.map(item => <Button key={item.name} label={item.name + " · " + item.caloriesPer100g + " ккал/100 г"} onPress={() => choose(item, "Встроенный справочник")} />)}</View>}
    {!chosen && !barcode && search === debounced && search.trim().length >= 2 && <View style={s.card}><Text style={s.heading}>Open Food Facts</Text>
      <QueryState loading={off.isLoading} error={off.error} retry={off.refetch} />
      {off.data?.results.map((item, i) => <Button key={item.barcode ?? item.name + i} label={item.name + " · " + (item.caloriesPer100g ?? "—") + " ккал/100 г"} onPress={() => choose(item, "Open Food Facts")} />)}
      {off.data?.results.length === 0 && <Text style={s.hint}>Совпадений нет. Можно заполнить запись вручную.</Text>}</View>}
    {chosen ? <View style={s.card}><Text style={s.heading}>{chosen.food.name}</Text><Text style={s.hint}>{chosen.source}</Text>
      <Field label="Порция, г" keyboardType="decimal-pad" value={grams} onChangeText={setGrams} />
      <Button label={editingLabel ? "Свернуть данные с этикетки" : "Указать данные с этикетки"} onPress={() => setEditingLabel(!editingLabel)} />
      {editingLabel && <><Text style={s.hint}>Пищевая ценность на 100 г. Оставьте неизвестные значения пустыми.</Text>{fields}</>}
      {scaled && <Text style={s.text}>{scaled.calories ?? "—"} ккал · Б {scaled.protein ?? "—"} · Ж {scaled.fat ?? "—"} · У {scaled.carbs ?? "—"} · алкоголь {scaled.alcohol ?? "—"} г</Text>}
      <Button label="Отменить выбор" onPress={() => setChosen(null)} /></View> :
      <View style={s.card}><Text style={s.heading}>Вручную</Text><Field label="Название блюда" maxLength={200} value={name} onChangeText={setName} />
      <Text style={s.hint}>Пищевая ценность за всю порцию. Оставьте неизвестные значения пустыми.</Text>{fields}</View>}
    <Feedback message={notice} /><Button primary label="Добавить в дневник" disabled={add.isPending || (!chosen && !name.trim())} onPress={submit} />
  </Screen>;
}
