"use client";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { FoodLogSection } from "@/components/nutrition/FoodLogSection";
import { AiPhotoCard } from "@/components/nutrition/AiPhotoCard";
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
export function NutritionTabs({ goalsData }: { goalsData: GoalsData }) {
  return (
    <Tabs defaultValue="log">
      <TabsList>
        <TabsTrigger value="log">Лог</TabsTrigger>
        <TabsTrigger value="ai">AI-фото</TabsTrigger>
        <TabsTrigger value="goals">Цели</TabsTrigger>
        <TabsTrigger value="custom">Мои продукты</TabsTrigger>
        <TabsTrigger value="plans">Планы</TabsTrigger>
      </TabsList>
      <TabsContent value="log">
        <FoodLogSection targets={goalsData.targets} />
      </TabsContent>
      <TabsContent value="ai">
        <AiPhotoCard />
      </TabsContent>
      <TabsContent value="goals">
        <GoalsSection initialData={goalsData} />
      </TabsContent>
      <TabsContent value="custom">
        <CustomFoodsSection />
      </TabsContent>
      <TabsContent value="plans">
        <NutritionPlansSection />
      </TabsContent>
    </Tabs>
  );
}
