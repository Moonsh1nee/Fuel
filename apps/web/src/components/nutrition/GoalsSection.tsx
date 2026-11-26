"use client";

import { localCalendarDay } from "@fuel/shared";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getGoalsData, removeWeight, saveProfile, saveWeight } from "@/lib/actions/goals";

type GoalsData = Awaited<ReturnType<typeof getGoalsData>>;

const ACTIVITY_LABELS: Record<string, string> = {
  SEDENTARY: "Сидячий",
  LIGHT: "Слабая активность",
  MODERATE: "Средняя",
  VERY_ACTIVE: "Высокая",
  EXTRA: "Очень высокая",
};

const GOAL_LABELS: Record<string, string> = {
  LOSE: "Похудение",
  MAINTAIN: "Поддержание",
  GAIN: "Набор массы",
};

const selectClass =
  "flex h-10 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/40";

function todayIso(): string {
  return localCalendarDay();
}

export function GoalsSection({ initialData }: { initialData: GoalsData }) {
  const [data, setData] = useState<GoalsData>(initialData);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const initialProfile = initialData.profile;
  const [sex, setSex] = useState(String(initialProfile?.sex ?? "MALE"));
  const [birthDate, setBirthDate] = useState(initialProfile?.birthDate ?? "1996-01-01");
  const [heightCm, setHeightCm] = useState(String(initialProfile?.heightCm ?? 180));
  const [activityLevel, setActivityLevel] = useState(String(initialProfile?.activityLevel ?? "MODERATE"));
  const [goalType, setGoalType] = useState(String(initialProfile?.goalType ?? "LOSE"));
  const [goalRate, setGoalRate] = useState(String(initialProfile?.goalRateKgPerWeek ?? 0.5));

  const [weightDate, setWeightDate] = useState(todayIso());
  const [weightKg, setWeightKg] = useState(String(initialData.weightLogs[0]?.weightKg ?? 80));

  function applyData(next: GoalsData) {
    setData(next);
    if (next.profile) {
      setSex(next.profile.sex);
      setBirthDate(next.profile.birthDate);
      setHeightCm(String(next.profile.heightCm));
      setActivityLevel(next.profile.activityLevel);
      setGoalType(next.profile.goalType);
      setGoalRate(String(next.profile.goalRateKgPerWeek));
    }
    if (next.weightLogs[0]) {
      setWeightKg(String(next.weightLogs[0].weightKg));
    }
  }

  async function handleSaveProfile() {
    setBusy(true);
    setStatus(null);
    try {
      await saveProfile({
        sex,
        birthDate,
        heightCm: Number(heightCm),
        activityLevel,
        goalType,
        goalRateKgPerWeek: Number(goalRate),
      });
      applyData(await getGoalsData());
      setStatus("Цели сохранены");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Ошибка сохранения");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddWeight() {
    setBusy(true);
    setStatus(null);
    try {
      await saveWeight({ date: weightDate, weightKg: Number(weightKg) });
      applyData(await getGoalsData());
      setStatus("Вес записан");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Ошибка записи веса");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveWeight(id: string) {
    setBusy(true);
    try {
      await removeWeight(id);
      applyData(await getGoalsData());
    } catch {
      setStatus("Не удалось удалить запись веса.");
    } finally {
      setBusy(false);
    }
  }

  const targets = data.targets;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-1 text-lg font-semibold">Профиль и цель</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Расход в покое (BMR) и с учётом активности (TDEE) помогают рассчитать дневной коридор калорий.
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sex">Пол</Label>
            <select id="sex" className={selectClass} value={sex} onChange={(e) => setSex(e.target.value)}>
              <option value="MALE">Мужской</option>
              <option value="FEMALE">Женский</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="birthDate">Дата рождения</Label>
            <Input id="birthDate" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="heightCm">Рост, см</Label>
            <Input id="heightCm" type="number" min={50} max={260} value={heightCm} onChange={(e) => setHeightCm(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activityLevel">Активность</Label>
            <select id="activityLevel" className={selectClass} value={activityLevel} onChange={(e) => setActivityLevel(e.target.value)}>
              {Object.entries(ACTIVITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="goalType">Цель</Label>
            <select id="goalType" className={selectClass} value={goalType} onChange={(e) => setGoalType(e.target.value)}>
              {Object.entries(GOAL_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="goalRate">Темп, кг/нед</Label>
            <Input id="goalRate" type="number" min={0} max={2} step={0.25} value={goalRate} onChange={(e) => setGoalRate(e.target.value)} />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <Button onClick={handleSaveProfile} disabled={busy}>
            Сохранить цели
          </Button>
          {status && <span role="status" className="text-sm text-muted-foreground">{status}</span>}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-1 text-lg font-semibold">Дневной коридор</h2>
        {targets ? (
          <>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="BMR" value={`${targets.bmr} ккал`} />
              <Stat label="TDEE" value={`${targets.tdee} ккал`} />
              <Stat label="Цель" value={`${targets.targetCalories} ккал`} />
              <Stat label="Коридор" value={`${targets.lowerBound}–${targets.upperBound}`} />
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span>Белки: {targets.proteinGrams} г</span>
              <span>Жиры: {targets.fatGrams} г</span>
              <span>Углеводы: {targets.carbsGrams} г</span>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Заполни профиль и добавь хотя бы одну запись веса.</p>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-1 text-lg font-semibold">Журнал веса</h2>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="weightDate">Дата</Label>
            <Input id="weightDate" type="date" value={weightDate} onChange={(e) => setWeightDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="weightKg">Вес, кг</Label>
            <Input id="weightKg" type="number" min={20} max={500} step={0.1} value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
          </div>
          <Button onClick={handleAddWeight} disabled={busy}>
            Добавить вес
          </Button>
        </div>

        <ul className="mt-4 divide-y divide-border text-sm">
          {data.weightLogs.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between py-2">
              <span>{entry.date}</span>
              <span className="font-medium">{entry.weightKg} кг</span>
              <Button variant="ghost" size="sm" onClick={() => handleRemoveWeight(entry.id)} disabled={busy}>
                Удалить
              </Button>
            </li>
          ))}
          {data.weightLogs.length === 0 && <li className="py-2 text-muted-foreground">Пока нет записей веса.</li>}
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/50 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-base font-semibold">{value}</div>
    </div>
  );
}
