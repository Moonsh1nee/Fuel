import { NutritionTabs } from "@/components/nutrition/NutritionTabs";
import { loadGoalsData } from "@/lib/services/goal-view";
import { requireUser } from "@/lib/auth-helpers";

export default async function NutritionPage({ searchParams }: { searchParams: Promise<{ add?: string }> }) {
  const [goalsData, params, userId] = await Promise.all([loadGoalsData(), searchParams, requireUser()]);
  return <><h1 className="page-title">Питание</h1><NutritionTabs goalsData={goalsData} addInitially={params.add === "1"} userId={userId}/></>;
}
