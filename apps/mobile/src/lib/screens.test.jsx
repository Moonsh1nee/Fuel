import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AccountGate } from "./account-gate";
import Diary from "../../app/(tabs)/index";

const state = vi.hoisted(() => ({ auth: {}, query: {} }));
vi.mock("./auth", () => ({ useAuth: () => state.auth }));
vi.mock("./day", () => ({ useDiaryDay: () => ({ day: "2024-02-29", setDay: vi.fn() }) }));
vi.mock("./api", () => ({ describeApiError: () => "Нет связи с сервером" }));
vi.mock("expo-router", () => ({ useRouter: () => ({ navigate: vi.fn() }) }));
vi.mock("./queries", () => ({
  useDaySummary: () => state.query, useDeleteFoodLog: () => ({}), useRestoreFoodLog: () => ({}),
}));
vi.mock("react-native", async () => {
  const React = await import("react");
  const node = ({ children }) => React.createElement("div", null, children);
  return {
    Text: node, View: node, ScrollView: node, TextInput: node, Pressable: node,
    ActivityIndicator: node, RefreshControl: node, StyleSheet: { create: o => o },
    FlatList: ({ data, renderItem, ListHeaderComponent, ListEmptyComponent, ListFooterComponent }) =>
      React.createElement("main", null, ListHeaderComponent, data.length
        ? data.map(item => React.createElement(React.Fragment, { key: item.id }, renderItem({ item }))) : ListEmptyComponent, ListFooterComponent),
  };
});

describe("protected native routes", () => {
  const render = () => renderToStaticMarkup(createElement(AccountGate, null, createElement("div", null, "Рецепт по QR")));
  it("keeps private content behind login until authentication resolves", () => {
    for (const status of ["loading", "unavailable", "signedOut"]) {
      state.auth = { status, retry: vi.fn(), message: "Нет сети" };
      expect(render()).not.toContain("Рецепт по QR");
      if (status === "signedOut") expect(render()).toContain("Вход в Fuel");
      if (status === "unavailable") expect(render()).toContain("Проверить соединение");
    }
    state.auth = { status: "signedIn", session: { user: { id: "a" } } };
    expect(render()).toContain("Рецепт по QR");
  });
});

describe("historical diary native screen", () => {
  const render = logs => {
    state.auth = { session: { user: { id: "a", email: "a@example.test" } } };
    state.query = { data: { logs, summary: { totalCalories: 0, totalAlcohol: 0 }, targets: null, progress: null } };
    return renderToStaticMarkup(createElement(Diary));
  };
  const row = { id: "one", name: "Вода", mealType: "SNACK", protein: null, fat: null, carbs: null };
  it("does not label an empty diary as zero intake", () => {
    const html = render([]);
    expect(html).toContain("2024-02-29");
    expect(html).toContain("За выбранный день записей пока нет");
    expect(html).not.toContain("Съедено");
  });
  it("distinguishes missing measurements and an explicitly logged zero", () => {
    expect(render([{ ...row, calories: null }])).toContain("Калории неизвестны");
    const html = render([{ ...row, calories: 0 }]);
    expect(html).toContain("0 ккал");
    expect(html).not.toContain("Калории неизвестны");
  });
});
