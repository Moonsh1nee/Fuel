import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as VideoThumbnails from "expo-video-thumbnails";
import { describeApiError } from "@/lib/api";
import type { AiCandidate } from "@/lib/api";
import { useAiEstimate, useAiEstimateFrames, useConfirmEstimate } from "@/lib/queries";

const VIDEO_FRAME_TIMES_MS = [500, 2000, 4000];

export default function AiScreen() {
  const estimate = useAiEstimate();
  const estimateFrames = useAiEstimateFrames();
  const confirm = useConfirmEstimate();
  const busy = estimate.isPending || estimateFrames.isPending;

  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [estimateId, setEstimateId] = useState<string | null>(null);
  const [items, setItems] = useState<AiCandidate[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  async function pickAndEstimate(fromCamera: boolean) {
    setStatus(null);
    const permission = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      setStatus("Нужен доступ к камере/галерее");
      return;
    }

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.6 })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.6 });

    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    setPreviewUri(asset.uri);
    setItems([]);
    setEstimateId(null);

    try {
      const data = await estimate.mutateAsync({
        uri: asset.uri,
        name: asset.fileName ?? "meal.jpg",
        type: asset.mimeType ?? "image/jpeg",
      });
      setEstimateId(data.estimateId);
      setItems(data.items);
      setStatus(`Распознано ${data.items.length} компонентов. Проверь граммы и подтверди.`);
    } catch (error) {
      setStatus(describeApiError(error));
    }
  }

  function updateItem(index: number, patch: Partial<AiCandidate>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  async function pickVideoAndEstimate() {
    setStatus(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setStatus("Нужен доступ к галерее");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["videos"],
      quality: 0.6,
    });
    if (result.canceled || !result.assets[0]) return;

    const videoUri = result.assets[0].uri;
    setItems([]);
    setEstimateId(null);
    setStatus("Извлекаю кадры из видео…");

    try {
      const frames = [];
      for (const time of VIDEO_FRAME_TIMES_MS) {
        try {
          const thumb = await VideoThumbnails.getThumbnailAsync(videoUri, { time, quality: 0.7 });
          frames.push({ uri: thumb.uri, name: `frame-${time}.jpg`, type: "image/jpeg" });
        } catch {
          // A short clip may have no frame at a given timestamp - skip it.
        }
      }

      if (frames.length === 0) {
        setStatus("Не удалось извлечь кадры из видео");
        return;
      }

      setPreviewUri(frames[0].uri);
      setStatus(`Отправляю ${frames.length} кадров…`);
      const data = await estimateFrames.mutateAsync(frames);
      setEstimateId(data.estimateId);
      setItems(data.items);
      setStatus(`Распознано ${data.items.length} компонентов. Проверь граммы и подтверди.`);
    } catch (error) {
      setStatus(describeApiError(error));
    }
  }

  async function submit() {
    if (!estimateId || items.length === 0) return;
    setStatus(null);
    try {
      const result = await confirm.mutateAsync({
        estimateId,
        mealType: "SNACK",
        items: items.map((item) => ({
          name: item.name,
          grams: item.estimatedWeightGrams,
          calories: item.calories,
          protein: item.protein,
          carbs: item.carbs,
          fat: item.fat,
          alcohol: item.alcohol,
        })),
      });
      setStatus(`Добавлено записей: ${result.created}`);
      setItems([]);
      setEstimateId(null);
      setPreviewUri(null);
    } catch (error) {
      setStatus(describeApiError(error));
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>AI по фото</Text>
      <Text style={styles.hint}>
        Сфотографируй еду — сервер распознает компоненты, а калории возьмёт из базы продуктов.
        Оценка приблизительная (±30–50 %), проверь граммы перед сохранением.
      </Text>

      {previewUri && <Image source={{ uri: previewUri }} style={styles.preview} />}

      <View style={styles.row}>
        <Pressable style={styles.button} onPress={() => pickAndEstimate(true)} disabled={busy}>
          <Ionicons name="camera" size={18} color="#fff" />
          <Text style={styles.buttonText}>Снять</Text>
        </Pressable>
        <Pressable
          style={[styles.button, styles.buttonSecondary]}
          onPress={() => pickAndEstimate(false)}
          disabled={busy}
        >
          <Ionicons name="images" size={18} color="#f4f6f8" />
          <Text style={[styles.buttonText, styles.buttonTextSecondary]}>Фото</Text>
        </Pressable>
      </View>

      <Pressable
        style={[styles.button, styles.buttonSecondary]}
        onPress={pickVideoAndEstimate}
        disabled={busy}
      >
        <Ionicons name="videocam" size={18} color="#f4f6f8" />
        <Text style={[styles.buttonText, styles.buttonTextSecondary]}>Видео (3 кадра)</Text>
      </Pressable>

      {busy && (
        <View style={styles.busyRow}>
          <ActivityIndicator color="#2f7dff" />
          <Text style={styles.hint}>Распознаю…</Text>
        </View>
      )}

      {status && <Text style={styles.status}>{status}</Text>}

      {items.map((item, index) => (
        <View key={index} style={styles.card}>
          <TextInput
            style={styles.input}
            value={item.name}
            onChangeText={(text) => updateItem(index, { name: text })}
          />
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.gramsInput]}
              keyboardType="numeric"
              value={String(item.estimatedWeightGrams)}
              onChangeText={(text) => updateItem(index, { estimatedWeightGrams: Number(text) || 0 })}
            />
            <Text style={styles.hint}>
              {item.calories ?? "?"} ккал · {item.status === "manual" ? "вручную" : "матч"} ·{" "}
              {item.confidence}
            </Text>
          </View>
        </View>
      ))}

      {items.length > 0 && (
        <Pressable style={styles.button} onPress={submit} disabled={confirm.isPending}>
          {confirm.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Подтвердить и записать</Text>
          )}
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0b0f14" },
  content: { padding: 16, paddingBottom: 48, gap: 12 },
  title: { fontSize: 26, fontWeight: "700", color: "#f4f6f8" },
  hint: { color: "#6b7887", fontSize: 12, lineHeight: 17 },
  preview: { width: "100%", height: 220, borderRadius: 16, backgroundColor: "#131a22" },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  button: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2f7dff",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flex: 1,
  },
  buttonSecondary: { backgroundColor: "#131a22" },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 15 },
  buttonTextSecondary: { color: "#f4f6f8" },
  busyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  card: { backgroundColor: "#131a22", borderRadius: 14, padding: 12, gap: 8 },
  input: {
    borderWidth: 1,
    borderColor: "#26313d",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#f4f6f8",
    backgroundColor: "#0f151c",
  },
  gramsInput: { width: 90 },
  status: { color: "#8b98a5", fontSize: 13 },
});
