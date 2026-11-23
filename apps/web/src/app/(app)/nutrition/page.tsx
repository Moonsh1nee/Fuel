import { NutritionTabs } from "@/components/nutrition/NutritionTabs";
import { loadGoalsData } from "@/lib/services/goal-view";

export default async function NutritionPage() {
  const goalsData = await loadGoalsData();

  return <NutritionTabs goalsData={goalsData} />;
}
