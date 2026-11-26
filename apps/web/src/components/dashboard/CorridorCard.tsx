import type { DailyTargets, MacroEntry } from "@fuel/shared";
import { Card, CardContent } from "@/components/ui/card";
import { metric } from "@/components/nutrition/diary-view";

export function CorridorCard({entries, targets, dateLabel}: {entries: MacroEntry[]; targets:DailyTargets|null; dateLabel:string}) {
  const calories = metric(entries.map(entry => entry.calories));
  const energy = calories.value === null ? null : Math.round(calories.value);
  const macros = [
    ["Белки", "protein", targets?.proteinGrams], ["Жиры", "fat", targets?.fatGrams],
    ["Углеводы", "carbs", targets?.carbsGrams], ["Алкоголь", "alcohol", null],
  ] as const;
  const corridor = targets && calories.complete && energy !== null
    ? energy < targets.lowerBound ? "Ниже коридора на " + (targets.lowerBound-energy) + " ккал"
      : energy > targets.upperBound ? "Выше коридора на " + (energy-targets.upperBound) + " ккал" : "В коридоре"
    : null;
  const scale = Math.max((targets?.upperBound ?? 1) * 1.12, (energy ?? 0) * 1.05, 1);
  const pct = (n:number) => (100*n/scale) + "%";
  return <Card><CardContent className="space-y-4 py-2">
    <h2 className="text-sm font-medium text-muted-foreground">{dateLabel}</h2>
    {!entries.length ? <p className="text-2xl font-semibold">Пока нет записей</p> :
      <div className="flex flex-wrap items-baseline gap-x-2"><strong className="text-4xl font-semibold">{energy ?? "—"}</strong>
        <span className="text-muted-foreground">{calories.complete ? "ккал" : energy === null ? "калорийность неизвестна" : "ккал по заполненным записям"}</span></div>}
    {targets ? <div className="space-y-2">
      <p className="text-sm">Дневной коридор <strong>{targets.lowerBound}–{targets.upperBound} ккал</strong></p>
      {corridor && energy !== null && <><div aria-hidden="true" className="relative h-2 overflow-hidden rounded-full bg-muted">
        <div className="absolute inset-y-0 bg-corridor-soft" style={{left:pct(targets.lowerBound),width:pct(targets.upperBound-targets.lowerBound)}} />
        <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{width:pct(energy)}} />
      </div><p className="text-sm text-muted-foreground">{corridor}</p></>}
    </div> : <p className="text-sm text-muted-foreground">Для расчёта коридора нужен профиль и запись веса на эту дату или раньше.</p>}
    {!!entries.length && <div className="grid grid-cols-2 gap-3 border-t pt-3 sm:grid-cols-4">{macros.map(([label,key,target]) => {
      const total = metric(entries.map(entry=>entry[key]));
      return <div key={key}><div className="text-xs text-muted-foreground">{label}</div>
        <p className="font-medium">{total.value === null ? "—" : Number(total.value.toFixed(1))}{total.value !== null && !total.complete && "⁺"}{target != null && <span className="text-muted-foreground"> / {target}</span>} г</p></div>;
    })}</div>}
    {entries.length > 0 && macros.some(([,key])=>!metric(entries.map(e=>e[key])).complete) &&
      <p className="text-xs text-muted-foreground">Прочерк означает, что данных нет. Знаком ⁺ отмечена сумма по заполненным записям.</p>}
  </CardContent></Card>;
}
