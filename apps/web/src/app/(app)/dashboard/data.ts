"use server";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-helpers";
import { getDailyTargets } from "@/lib/services/goal.service";
import { isCalendarDay } from "@fuel/shared";
import { calendarRange } from "@/lib/calendar";
import { moveDay } from "@/components/nutrition/diary-view";

export async function loadDashboard(day:string) {
  if(!isCalendarDay(day)) throw new Error("Некорректная дата");
  const userId = await requireUser();
  const start = moveDay(day,-13);
  const tomorrow = moveDay(day,1);
  const [logs,workout,records,plan,targets] = await Promise.all([
    prisma.foodLog.findMany({
      where:{userId,deletedAt:null,...calendarRange(start,tomorrow)},
      select:{date:true,dayKey:true,calories:true,protein:true,carbs:true,fat:true,alcoholGrams:true},
    }),
    prisma.workoutLog.findFirst({
      where:{userId,...calendarRange(day,tomorrow)},
      select:{durationMinutes:true,exerciseLogs:{select:{id:true,name:true,sets:true,repsPerSet:true}}},
    }),
    prisma.personalRecord.findMany({where:{userId},orderBy:{achievedAt:"desc"},take:5,select:{id:true,exerciseName:true,value:true,unit:true}}),
    prisma.nutritionPlan.findFirst({where:{userId,isActive:true},select:{name:true,targetCalories:true,targetProtein:true,targetFat:true,targetCarbs:true}}),
    getDailyTargets(userId,day),
  ]);
  return {logs:logs.map(({date,dayKey,alcoholGrams,...row})=>({...row,dayKey:dayKey??date.toISOString().slice(0,10),alcohol:alcoholGrams})),workout,records,plan,targets};
}
