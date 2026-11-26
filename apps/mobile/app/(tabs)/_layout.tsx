import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { AccountGate } from "@/lib/account-gate";
import { colors } from "@/lib/ui";

export default function TabsLayout() {
  return (
    <AccountGate><Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: "#0b0f14", borderTopColor: "#1b242e" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "День",
          tabBarIcon: ({ color, size }) => <Ionicons name="today" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: "Добавить",
          tabBarIcon: ({ color, size }) => <Ionicons name="add-circle" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: "AI",
          tabBarIcon: ({ color, size }) => <Ionicons name="camera" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="goals"
        options={{
          title: "Цели",
          tabBarIcon: ({ color, size }) => <Ionicons name="trending-up" color={String(color)} size={size} />,
        }}
      />
    </Tabs></AccountGate>
  );
}
