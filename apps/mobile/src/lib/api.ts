import axios from "axios";
import * as SecureStore from "expo-secure-store";

export const TOKEN_KEY = "fuel.apiToken";

/** Base URL of the Fuel API (web app serves /api/v1). */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3001";

/** Envelope returned by every /api/v1 handler. */
export interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export const api = axios.create({
  baseURL: `${API_URL}/api/v1`,
  timeout: 30_000,
});

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Unwraps the { ok, data } envelope, turning failures into thrown errors. */
export function unwrap<T>(envelope: ApiEnvelope<T>): T {
  if (!envelope.ok || envelope.data === undefined) {
    throw new Error(envelope.error ?? "REQUEST_FAILED");
  }
  return envelope.data;
}

/** Maps transport errors to a human-readable reason for the UI. */
export function describeApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const code = (error.response?.data as ApiEnvelope<unknown> | undefined)?.error;
    if (code === "UNAUTHORIZED") return "Сессия истекла, войди заново";
    if (code === "AI_NOT_CONFIGURED") return "AI не настроен на сервере (нет ANTHROPIC_API_KEY)";
    if (code === "RATE_LIMITED") return "Слишком часто, подожди минуту";
    if (code === "IMAGE_TOO_LARGE") return "Фото слишком большое (макс. 8 МБ)";
    if (code) return code;
    return error.message;
  }
  return error instanceof Error ? error.message : "Неизвестная ошибка";
}

export interface ApiUser {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
}

export interface DaySummary {
  logs: Array<{
    id: string;
    name: string;
    mealType: string;
    calories: number | null;
    protein: number | null;
    carbs: number | null;
    fat: number | null;
    alcoholGrams: number | null;
    gramsLogged: number | null;
  }>;
  summary: {
    totalCalories: number;
    totalProtein: number;
    totalCarbs: number;
    totalFat: number;
    totalAlcohol: number;
    entriesCount: number;
  };
  targets: {
    bmr: number;
    tdee: number;
    targetCalories: number;
    lowerBound: number;
    upperBound: number;
    proteinGrams: number;
    carbsGrams: number;
    fatGrams: number;
  } | null;
  progress: {
    consumedCalories: number;
    withinBounds: boolean;
    remainingToTarget: number;
    overUpper: number;
    lowerBound: number;
    upperBound: number;
  } | null;
}

export interface NormalizedFood {
  barcode: string | null;
  name: string;
  caloriesPer100g: number | null;
  proteinPer100g: number | null;
  carbsPer100g: number | null;
  fatPer100g: number | null;
  alcoholPer100g?: number | null;
}

export interface AiCandidate {
  name: string;
  estimatedWeightGrams: number;
  confidence: "high" | "medium" | "low";
  status: "matched" | "manual";
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  alcohol?: number;
}

export interface AiEstimate {
  estimateId: string;
  items: AiCandidate[];
}
