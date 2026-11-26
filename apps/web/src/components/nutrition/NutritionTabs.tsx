"use client";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { FoodLogSection } from "@/components/nutrition/FoodLogSection";

import { GoalsSection } from "@/components/nutrition/GoalsSection";
import { CustomFoodsSection } from "@/components/nutrition/CustomFoodsSection";
import { NutritionPlansSection } from "@/components/nutrition/NutritionPlansSection";

export type GoalsData = Awaited<
  ReturnType<typeof import("@/lib/services/goal-view").loadGoalsData>
>;

/**
 * Tab switching must live in a client component: when Tabs and its panels were
 * rendered from a Server Component, Base UI's tabs received their children as
 * already-created elements and clicks/keyboard never changed the active panel.
 */
export function NutritionTabs({ goalsData, userId, addInitially }: { goalsData: GoalsData; userId:string; addInitially:boolean }) {
  return (
    <Tabs defaultValue="log">
      <TabsList aria-label="Разделы питания">
        <TabsTrigger value="log">Дневник</TabsTrigger>
        <TabsTrigger value="custom">Мои продукты</TabsTrigger>
        <TabsTrigger value="goals">Цели и планы</TabsTrigger>
      </TabsList>
      <TabsContent value="log">
        <FoodLogSection userId={userId} addInitially={addInitially} />
      </TabsContent>
      <TabsContent value="goals">
        <GoalsSection initialData={goalsData} />
        <details className="mt-4 rounded-lg border p-4">
          <summary className="cursor-pointer font-medium">Планы питания</summary>
          <p className="my-3 text-sm text-muted-foreground">Собственные цели по калориям и БЖУ для меню. Активный план отображается в сводке дня.</p>
          <NutritionPlansSection />
        </details>
      </TabsContent>
      <TabsContent value="custom">
        <CustomFoodsSection />
      </TabsContent>
    </Tabs>
  );
}
