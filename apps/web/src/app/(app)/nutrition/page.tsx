import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { FoodLogSection } from "@/components/nutrition/FoodLogSection";
import { NutritionPlansSection } from "@/components/nutrition/NutritionPlansSection";
import { CustomFoodsSection } from "@/components/nutrition/CustomFoodsSection";
import { GoalsSection } from "@/components/nutrition/GoalsSection";
import { AiPhotoCard } from "@/components/nutrition/AiPhotoCard";
import { loadGoalsData } from "@/lib/services/goal-view";

export default async function NutritionPage() {
  const goalsData = await loadGoalsData();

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
        <FoodLogSection />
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
