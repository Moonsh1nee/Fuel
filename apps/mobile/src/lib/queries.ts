import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  api,
  describeApiError,
  unwrap,
  type AiEstimate,
  type ApiEnvelope,
  type DaySummary,
  type NormalizedFood,
} from "@/lib/api";

export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function useDaySummary(date: string) {
  return useQuery({
    queryKey: ["day", date],
    queryFn: async () => {
      const response = await api.get<ApiEnvelope<DaySummary>>(`/days/${date}`);
      return unwrap(response.data);
    },
  });
}

export interface FoodLogInput {
  date: string;
  mealType: string;
  name: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  alcoholGrams?: number;
  gramsLogged?: number;
}

export function useAddFoodLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: FoodLogInput) => {
      const response = await api.post("/food-logs", input);
      return unwrap(response.data);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["day"] }),
    onError: (error) => {
      throw new Error(describeApiError(error));
    },
  });
}

export function useDeleteFoodLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/food-logs/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["day"] }),
  });
}

export function useFoodSearch(query: string) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: ["food-search", trimmed],
    enabled: trimmed.length >= 2,
    queryFn: async () => {
      const response = await api.get<ApiEnvelope<{ results: NormalizedFood[] }>>("/foods/search", {
        params: { q: trimmed },
      });
      return unwrap(response.data).results;
    },
  });
}

export function useBarcodeLookup(barcode: string) {
  const trimmed = barcode.trim();
  return useQuery({
    queryKey: ["barcode", trimmed],
    enabled: trimmed.length >= 8,
    retry: false,
    queryFn: async () => {
      const response = await api.get<ApiEnvelope<NormalizedFood>>(`/foods/barcode/${trimmed}`);
      return unwrap(response.data);
    },
  });
}

export interface GoalsPayload {
  bmr: number;
  tdee: number;
  targetCalories: number;
  lowerBound: number;
  upperBound: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
}

export function useGoals() {
  return useQuery({
    queryKey: ["goals"],
    queryFn: async () => {
      const response = await api.get<ApiEnvelope<{ targets: GoalsPayload | null }>>("/goals");
      return unwrap(response.data).targets;
    },
  });
}

export interface ProfileInput {
  sex: "MALE" | "FEMALE";
  birthDate: string;
  heightCm: number;
  activityLevel: "SEDENTARY" | "LIGHT" | "MODERATE" | "VERY_ACTIVE" | "EXTRA";
  goalType: "LOSE" | "MAINTAIN" | "GAIN";
  goalRateKgPerWeek: number;
}

export function useSaveGoals() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ProfileInput) => {
      const response = await api.put<ApiEnvelope<{ targets: GoalsPayload | null }>>("/goals", input);
      return unwrap(response.data).targets;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["goals"] });
      void queryClient.invalidateQueries({ queryKey: ["day"] });
    },
  });
}

export function useWeightLog() {
  return useQuery({
    queryKey: ["weight-log"],
    queryFn: async () => {
      const response = await api.get<ApiEnvelope<Array<{ id: string; date: string; weightKg: number }>>>(
        "/weight-log",
      );
      return unwrap(response.data);
    },
  });
}

export function useAddWeight() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { date: string; weightKg: number }) => {
      const response = await api.post("/weight-log", input);
      return unwrap(response.data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["weight-log"] });
      void queryClient.invalidateQueries({ queryKey: ["goals"] });
    },
  });
}

export function useAiEstimate() {
  return useMutation({
    mutationFn: async (file: { uri: string; name: string; type: string }) => {
      const form = new FormData();
      // React Native's FormData accepts this file descriptor shape.
      form.append("image", { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
      const response = await api.post<ApiEnvelope<AiEstimate>>("/ai/estimate", form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 90_000,
      });
      return unwrap(response.data);
    },
  });
}

/** Video path: several extracted frames uploaded as repeated "frames" fields. */
export function useAiEstimateFrames() {
  return useMutation({
    mutationFn: async (frames: Array<{ uri: string; name: string; type: string }>) => {
      const form = new FormData();
      for (const frame of frames) {
        form.append("frames", { uri: frame.uri, name: frame.name, type: frame.type } as unknown as Blob);
      }
      const response = await api.post<ApiEnvelope<AiEstimate>>("/ai/estimate", form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 120_000,
      });
      return unwrap(response.data);
    },
  });
}

export function useConfirmEstimate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      estimateId: string;
      mealType: string;
      items: Array<{
        name: string;
        grams: number;
        calories?: number;
        protein?: number;
        carbs?: number;
        fat?: number;
        alcohol?: number;
      }>;
    }) => {
      const response = await api.post<ApiEnvelope<{ created: number }>>("/ai/confirm", input);
      return unwrap(response.data);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["day"] }),
  });
}
