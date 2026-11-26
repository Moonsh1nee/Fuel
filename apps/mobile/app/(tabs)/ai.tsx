import { useRef, useState } from "react";
import { ActivityIndicator, Image, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as VideoThumbnails from "expo-video-thumbnails";
import { describeApiError } from "@/lib/api";
import { useDiaryDay } from "@/lib/day";
import { editCandidate, nutrientKeys, nutrientLabels, prepareCandidate, type CandidateDraft, type Meal } from "@/lib/mobile-state";
import { useAiEstimate, useConfirmEstimate, type MediaFile } from "@/lib/queries";
import { Button, colors, DayPicker, Feedback, Field, MealPicker, Screen, s } from "@/lib/ui";

const sources = { custom: "Ваш продукт", reference: "Встроенный справочник", off: "Open Food Facts" };
const confidence = { high: "высокая", medium: "средняя", low: "низкая" };
type Upload = { kind: "image" | "frames"; files: MediaFile[] };

async function pickMedia(kind: "camera" | "gallery" | "video"): Promise<Upload | null> {
  if (kind === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
    throw new Error("Разрешите доступ к камере в настройках телефона или выберите фото.");
  }
  const result = kind === "camera" ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 }) :
    await ImagePicker.launchImageLibraryAsync({ mediaTypes: kind === "video" ? ["videos"] : ["images"], quality: 0.7 });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  if (kind !== "video") return { kind: "image", files: [{ uri: asset.uri, name: asset.fileName ?? "meal.jpg", type: asset.mimeType ?? "image/jpeg", blob: asset.file }] };
  const files: MediaFile[] = [];
  for (const time of [0, 1500, 3500]) {
    if (asset.duration != null && time > 0 && time >= asset.duration) continue;
    try {
      const frame = await VideoThumbnails.getThumbnailAsync(asset.uri, { time, quality: 0.7 });
      files.push({ uri: frame.uri, name: "frame-" + time + ".jpg", type: "image/jpeg" });
    } catch { /* Decoder can reject individual timestamps in short clips. */ }
  }
  if (!files.length) throw new Error("Не удалось извлечь кадры. Выберите другой ролик или фото.");
  return { kind: "frames", files };
}

export default function AiScreen() {
  const estimate = useAiEstimate(), confirm = useConfirmEstimate();
  const { day, setDay } = useDiaryDay();
  const [meal, setMeal] = useState<Meal>("SNACK");
  const [upload, setUpload] = useState<Upload | null>(null);
  const [estimateId, setEstimateId] = useState<string | null>(null);
  const [items, setItems] = useState<CandidateDraft[]>([]);
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState<string | null>(null);
  const locked = useRef(false);
  const pending = busy || confirm.isPending;
  async function recognize(kind: "camera" | "gallery" | "video" | "retry") {
    if (locked.current) return;
    locked.current = true; setBusy(true); setNotice(null);
    try {
      const media = kind === "retry" ? upload : await pickMedia(kind);
      if (!media) return;
      setUpload(media); setEstimateId(null); setItems([]);
      const result = await estimate.mutateAsync(media);
      setItems(result.items.map(editCandidate)); setEstimateId(result.estimateId);
      setNotice(result.items.length ? "Проверьте источники, порции и дату записи." : "Компоненты не распознаны.");
    } catch (error) { setNotice(describeApiError(error)); }
    finally { locked.current = false; setBusy(false); }
  }
  function update(id: string, patch: Partial<CandidateDraft>) {
    setItems(current => current.map(draft => draft.candidate.id === id ? { ...draft, ...patch } : draft));
  }
  async function save() {
    if (!estimateId || locked.current) return;
    const inputs = items.flatMap(item => prepareCandidate(item)?.input ?? []);
    if (!inputs.length || inputs.length !== items.length) { setNotice("Проверьте названия, граммы и значения на 100 г."); return; }
    locked.current = true;
    try {
      const result = await confirm.mutateAsync({ estimateId, date: day, mealType: meal, items: inputs });
      setItems([]); setEstimateId(null); setUpload(null); setNotice("Записей добавлено: " + result.created + " · " + day);
    } catch (error) { setNotice(describeApiError(error)); }
    finally { locked.current = false; }
  }
  return <Screen title="Еда по фото"><Text style={s.hint}>AI оценивает состав и массу. Пищевая ценность берётся из справочника или с вашей этикетки.</Text>
    <View style={s.row}><Button label="Снять фото" onPress={() => recognize("camera")} disabled={pending} />
      <Button label="Выбрать фото" onPress={() => recognize("gallery")} disabled={pending} />
      <Button label="Видео (до 3 кадров)" onPress={() => recognize("video")} disabled={pending} /></View>
    {upload && <Image accessibilityLabel="Выбранное фото еды" source={{ uri: upload.files[0].uri }} style={{ width: "100%", height: 180, borderRadius: 12 }} />}
    {busy && <ActivityIndicator accessibilityLabel="Распознавание" color={colors.accent} />}
    <Feedback message={notice} />
    {upload && !estimateId && !busy && <Button label="Повторить распознавание" onPress={() => recognize("retry")} />}
    {items.map(draft => {
      const c = draft.candidate, result = prepareCandidate(draft);
      return <View key={c.id} style={s.card}><Text style={s.heading}>{c.name}</Text>
        <Text style={s.hint}>Источник: {c.source ? sources[c.source] : "данные нужно ввести вручную"} · Уверенность AI: {confidence[c.confidence]}</Text>
        <Field label="Название в дневнике" maxLength={200} value={draft.name} onChangeText={name => update(c.id, { name })} editable={!pending} />
        <Field label="Порция, г" keyboardType="decimal-pad" value={draft.grams} onChangeText={grams => update(c.id, { grams })} editable={!pending} />
        {c.status === "manual" && <><Text style={s.hint}>Укажите значения на 100 г. Пустое поле сохранится как неизвестное.</Text>
          {nutrientKeys.map(key => <Field key={key} label={nutrientLabels[key] + " на 100 г"} value={draft.manual[key]} keyboardType="decimal-pad" editable={!pending}
            onChangeText={value => update(c.id, { manual: { ...draft.manual, [key]: value } })} />)}</>}
        {result ? <Text style={s.text}>На порцию: {result.scaled.calories ?? "—"} ккал · Б {result.scaled.protein ?? "—"} · Ж {result.scaled.fat ?? "—"} · У {result.scaled.carbs ?? "—"} · алкоголь {result.scaled.alcohol ?? "—"} г</Text> :
          <Text style={s.error}>Проверьте название, порцию и значения на 100 г.</Text>}
        <Button label="Исключить из записи" disabled={pending} onPress={() => setItems(current => current.filter(i => i.candidate.id !== c.id))} /></View>;
    })}
    {!!items.length && <><DayPicker day={day} onChange={setDay} /><MealPicker value={meal} onChange={setMeal} />
      <Button primary label="Подтвердить и записать" disabled={pending || items.some(i => !prepareCandidate(i))} onPress={save} /></>}
  </Screen>;
}
