import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { unwrap, type AiEstimate, type ApiEnvelope, type DaySummary, type NormalizedFood } from "./api";
import { useAccount } from "./auth";
import { accountKey, type ConfirmItem, type Meal, type ProfileInput } from "./mobile-state";

export function useResource<T>(key: string[], path: string, enabled = true) {
  const { user, client } = useAccount();
  return useQuery({
    queryKey: accountKey(user.id, ...key), enabled,
    queryFn: async ({ signal }) => {
      const response = await client.get<ApiEnvelope<T>>(path, { signal });
      return unwrap(response.data);
    },
  });
}

export function useDaySummary(date: string) {
  return useResource<DaySummary>(["day", date], "/days/" + date);
}

interface FoodLogInput {
  date: string;
  mealType: Meal;
  name: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  alcoholGrams?: number;
  gramsLogged?: number;
}

export function useAddFoodLog() {
  const { client, user } = useAccount();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (input: FoodLogInput) => unwrap((await client.post("/food-logs", input)).data),
    onSuccess: (_data, input) => cache.invalidateQueries({ queryKey: accountKey(user.id, "day", input.date) }),
  });
}

export function useDeleteFoodLog() {
  const { client, user } = useAccount();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await client.delete("/food-logs/" + encodeURIComponent(id)); },
    onSuccess: () => cache.invalidateQueries({ queryKey: accountKey(user.id, "day") }),
  });
}

export function useRestoreFoodLog() {
  const { client, user } = useAccount();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await client.post("/food-logs/" + encodeURIComponent(id) + "/restore"); },
    onSuccess: () => cache.invalidateQueries({ queryKey: accountKey(user.id, "day") }),
  });
}

export function useFoodSearch(query: string) {
  const q = query.trim();
  return useResource<{ results: NormalizedFood[] }>(["food-search", q], "/foods/search?q=" + encodeURIComponent(q), q.length >= 2);
}

export function useBarcodeLookup(barcode: string) {
  return useResource<NormalizedFood>(["barcode", barcode], "/foods/barcode/" + encodeURIComponent(barcode), !!barcode);
}

export function useGoals() {
  return useResource<{ targets: DaySummary["targets"] }>(["goals"], "/goals");
}

export function useProfile() {
  return useResource<ProfileInput | null>(["profile"], "/profile");
}

export function useSaveGoals() {
  const { client, user } = useAccount();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (input: ProfileInput) => unwrap((await client.put<ApiEnvelope<ProfileInput>>("/profile", input)).data),
    onSuccess: async profile => {
      cache.setQueryData(accountKey(user.id, "profile"), profile);
      await Promise.all(["goals", "day"].map(k => cache.invalidateQueries({ queryKey: accountKey(user.id, k) })));
    },
  });
}

export function useWeightLog() {
  return useResource<{ id: string; date: string; weightKg: number }[]>(["weight-log"], "/weight-log");
}

export function useAddWeight() {
  const { client, user } = useAccount();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (input: { date: string; weightKg: number }) => unwrap((await client.post("/weight-log", input)).data),
    onSuccess: () => Promise.all(["weight-log", "goals", "day"].map(k => cache.invalidateQueries({ queryKey: accountKey(user.id, k) }))),
  });
}

export type MediaFile = { uri: string; name: string; type: string; blob?: Blob };
export function useAiEstimate() {
  const { client, controller } = useAccount();
  return useMutation({
    retry: false,
    mutationFn: async (media: { kind: "image" | "frames"; files: MediaFile[] }) => {
      const form = new FormData();
      for (const file of media.files) {
        // Native FormData resolves this descriptor via the platform URI loader.
        if (file.blob) form.append(media.kind, file.blob, file.name);
        else form.append(media.kind, { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
      }
      const response = await client.post<ApiEnvelope<AiEstimate>>("/ai/estimate", form, {
        headers: { "Content-Type": "multipart/form-data" }, timeout: 60_000,
        signal: controller.signal,
      });
      return unwrap(response.data);
    },
  });
}

export function useConfirmEstimate() {
  const { user, client } = useAccount();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (input: { estimateId: string; date: string; mealType: Meal; items: ConfirmItem[] }) =>
      unwrap((await client.post<ApiEnvelope<{ created: number }>>("/ai/confirm", input)).data),
    onSuccess: (_data, input) => cache.invalidateQueries({ queryKey: accountKey(user.id, "day", input.date) }),
  });
}
