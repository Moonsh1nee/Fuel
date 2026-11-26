import axios, { CanceledError, isAxiosError } from "axios";
import type { Candidate } from "./mobile-state";

export const TOKEN_KEY = "fuel.apiToken";
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? (__DEV__ ? "http://localhost:3001" : "")).replace(/\/+$/, "");

export interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

/** An immutable bearer and abort controller belong to one identity only. */
export function createApi(token?: string, signal?: AbortSignal) {
  // Axios exposes create on its default instance in its TypeScript declarations.
  // eslint-disable-next-line import/no-named-as-default-member
  const client = axios.create({
    baseURL: API_URL + "/api/v1", timeout: 30_000, signal,
    headers: token ? { Authorization: "Bearer " + token } : undefined,
  });
  client.interceptors.request.use(config => {
    if (!API_URL || (!__DEV__ && !/^https:\/\//i.test(API_URL))) {
      throw new Error("Для этой сборки нужен HTTPS-адрес API в EXPO_PUBLIC_API_URL.");
    }
    if (signal?.aborted) throw new CanceledError();
    return config;
  });
  return client;
}

export function unwrap<T>(envelope: ApiEnvelope<T>): T {
  if (!envelope.ok || envelope.data === undefined) throw new Error(envelope.error ?? "REQUEST_FAILED");
  return envelope.data;
}

const errors: Record<string, string> = {
  UNAUTHORIZED: "Сессия истекла. Войдите снова.",
  INVALID_CREDENTIALS: "Проверьте email и пароль.",
  AI_NOT_CONFIGURED: "Распознавание не настроено на сервере.",
  RATE_LIMITED: "Лимит запросов исчерпан. Повторите позже.",
  AI_BUDGET_EXCEEDED: "Лимит распознавания исчерпан. Повторите позже.",
  NOTHING_RECOGNIZED: "Компоненты не распознаны. Попробуйте другой снимок или добавьте еду вручную.",
  IMAGE_TOO_LARGE: "Файл слишком большой. Выберите меньший снимок.",
  OFF_UNAVAILABLE: "Open Food Facts сейчас недоступен. Повторите поиск позже или используйте встроенный справочник.",
  UNSUPPORTED_IMAGE: "Выберите фото в формате JPEG, PNG, WebP или GIF.",
  UPLOAD_TOO_LARGE: "Суммарный размер файлов слишком велик. Выберите более короткий ролик или фото.",
  AI_BUSY: "Все слоты распознавания заняты. Повторите позже.",
  AI_PROVIDER_FAILED: "Сервис распознавания не ответил. Можно повторить запрос или внести блюдо вручную.",
  INVALID_INPUT: "Проверьте введённые данные.",
};

export function describeApiError(error: unknown): string {
  if (isAxiosError(error)) {
    if (!error.response) return "Нет связи с сервером. Проверьте сеть и повторите.";
    const code = (error.response.data as ApiEnvelope<unknown> | undefined)?.error;
    if (code && errors[code]) return errors[code];
    if (error.response.status === 404) return "Запись недоступна в этом аккаунте или удалена.";
    if (error.response.status === 429) return errors.RATE_LIMITED;
    if (error.response.status >= 500) return "Сервис временно недоступен. Повторите позже.";
    return "Сервер отклонил запрос. Проверьте данные и повторите.";
  }
  return error instanceof Error ? (errors[error.message] ?? error.message) : "Не удалось выполнить запрос.";
}

export interface ApiUser {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
}

export interface DaySummary {
  logs: {
    id: string;
    name: string;
    mealType: string;
    calories: number | null;
    protein: number | null;
    carbs: number | null;
    fat: number | null;
    alcoholGrams: number | null;
    gramsLogged: number | null;
  }[];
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

export interface AiEstimate {
  estimateId: string;
  items: Candidate[];
}
