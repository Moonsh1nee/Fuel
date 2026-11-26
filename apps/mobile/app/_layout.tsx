import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { AuthProvider } from "@/lib/auth";
import { DiaryDayProvider } from "@/lib/day";
import { colors } from "@/lib/ui";

function Routes() {
  return <DiaryDayProvider>
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
  </DiaryDayProvider>;
}

export default function RootLayout() {
  const [cache] = useState(() => new QueryClient({ defaultOptions: {
    queries: { retry: false, staleTime: 15_000 }, mutations: { retry: false },
  }}));
  return <SafeAreaProvider><SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: colors.bg }}>
    <QueryClientProvider client={cache}><AuthProvider><StatusBar style="light" /><Routes /></AuthProvider></QueryClientProvider>
  </SafeAreaView></SafeAreaProvider>;
}
