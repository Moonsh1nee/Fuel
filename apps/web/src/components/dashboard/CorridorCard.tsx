import { computeDailyProgress, type DailyTargets, type MacroEntry } from "@fuel/shared";
import { Card, CardContent } from "@/components/ui/card";

interface CorridorCardProps {
  entries: MacroEntry[];
  targets: DailyTargets | null;
  dateLabel: string;
}

interface DayTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  alcohol: number;
}

/**
 * The dashboard's answer to "how am I doing today": consumed calories against
 * the safe corridor, with the corridor drawn as a band on the bar so being
 * under, inside or over is readable at a glance.
 */
export function CorridorCard({ entries, targets, dateLabel }: CorridorCardProps) {
  const totals = entries.reduce<DayTotals>(
    (acc, entry) => ({
      calories: acc.calories + (entry.calories ?? 0),
      protein: acc.protein + (entry.protein ?? 0),
      carbs: acc.carbs + (entry.carbs ?? 0),
      fat: acc.fat + (entry.fat ?? 0),
      alcohol: acc.alcohol + (entry.alcohol ?? 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, alcohol: 0 },
  );

  if (!targets) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-2 py-6">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted-foreground">Сегодня, {dateLabel}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-semibold tabular-nums">{Math.round(totals.calories)}</span>
            <span className="text-sm text-muted-foreground">ккал</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Заполни профиль и вес на вкладке «Цели» — появится дневной коридор.
          </p>
        </CardContent>
      </Card>
    );
  }

  const progress = computeDailyProgress(entries, targets);
  // Scale the bar a little past the upper edge so going over stays visible.
  const scaleMax = Math.max(targets.upperBound * 1.15, progress.consumedCalories * 1.05, 1);
  const pct = (value: number) => `${Math.min(100, Math.max(0, (value / scaleMax) * 100))}%`;

  const status = progress.withinBounds
    ? { label: "В коридоре", tone: "text-emerald-600 dark:text-emerald-400" }
    : progress.consumedCalories > targets.upperBound
      ? { label: `Выше на ${Math.round(progress.overUpper)} ккал`, tone: "text-amber-600 dark:text-amber-400" }
      : { label: `Ниже на ${Math.round(targets.lowerBound - progress.consumedCalories)} ккал`, tone: "text-muted-foreground" };

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 py-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-sm text-muted-foreground">Сегодня, {dateLabel}</span>
          <span className={`text-sm font-medium ${status.tone}`}>{status.label}</span>
        </div>

        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-4xl font-semibold leading-none tabular-nums">
            {Math.round(totals.calories)}
          </span>
          <span className="text-sm text-muted-foreground">
            из {targets.targetCalories} ккал · коридор {targets.lowerBound}–{targets.upperBound}
          </span>
        </div>

        <div
          className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted"
          role="img"
          aria-label={`Съедено ${Math.round(totals.calories)} ккал из коридора ${targets.lowerBound}–${targets.upperBound}`}
        >
          {/* corridor band */}
          <div
            className="absolute inset-y-0 bg-emerald-500/20"
            style={{ left: pct(targets.lowerBound), width: pct(targets.upperBound - targets.lowerBound) }}
          />
          {/* consumed */}
          <div
            className={`absolute inset-y-0 left-0 rounded-full ${
              progress.withinBounds
                ? "bg-emerald-500"
                : progress.consumedCalories > targets.upperBound
                  ? "bg-amber-500"
                  : "bg-foreground/70"
            }`}
            style={{ width: pct(totals.calories) }}
          />
        </div>

        <div className="grid grid-cols-3 gap-3 text-sm">
          <MacroLine label="Белки" value={totals.protein} target={targets.proteinGrams} />
          <MacroLine label="Жиры" value={totals.fat} target={targets.fatGrams} />
          <MacroLine label="Углеводы" value={totals.carbs} target={targets.carbsGrams} />
        </div>

        {totals.alcohol > 0 && (
          <p className="text-xs text-muted-foreground">Алкоголь: {totals.alcohol.toFixed(1)} г</p>
        )}
      </CardContent>
    </Card>
  );
}

function MacroLine({ label, value, target }: { label: string; value: number; target: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="tabular-nums">
        <span className="font-medium">{Math.round(value)}</span>
        <span className="text-muted-foreground"> / {target} г</span>
      </span>
    </div>
  );
}
