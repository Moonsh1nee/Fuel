import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import { useAuth } from "@/lib/auth";

export default function TabsLayout() {
  const { status } = useAuth();
  if (status !== "signedIn") return <Redirect href="/login" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#2f7dff",
        tabBarInactiveTintColor: "#6b7887",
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
    </Tabs>
  );
}
