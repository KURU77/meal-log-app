import { evaluateNutrient, NutrientEvaluation } from '../data/nutrientTargets';
import {
  AllRecords,
  DayRecords,
  MEAL_TYPES,
  NUTRIENT_KEYS,
  Nutrients,
  RecordedFood,
  ZERO_NUTRIENTS,
} from '../types';

export function addNutrients(a: Nutrients, b: Nutrients, factor = 1): Nutrients {
  const out = { ...a };
  for (const key of NUTRIENT_KEYS) {
    out[key] = a[key] + b[key] * factor;
  }
  return out;
}

export function sumFoods(foods: RecordedFood[]): Nutrients {
  return foods.reduce((acc, f) => addNutrients(acc, f.nutrients, f.servings), { ...ZERO_NUTRIENTS });
}

export function sumDay(day: DayRecords | undefined): Nutrients {
  let total = { ...ZERO_NUTRIENTS };
  if (!day) return total;
  for (const mealType of MEAL_TYPES) {
    const meal = day[mealType];
    if (meal) total = addNutrients(total, sumFoods(meal.foods));
  }
  return total;
}

/** 指定日を含む過去N日の平均(記録がある日のみで割る) */
export function averageOverDays(records: AllRecords, endDateKey: string, days: number): { average: Nutrients; recordedDays: number } {
  const end = parseDateKey(endDateKey);
  let total = { ...ZERO_NUTRIENTS };
  let recordedDays = 0;
  for (let i = 0; i < days; i++) {
    const d = new Date(end);
    d.setDate(d.getDate() - i);
    const day = records[toDateKey(d)];
    if (day && MEAL_TYPES.some((m) => day[m] && day[m]!.foods.length > 0)) {
      total = addNutrients(total, sumDay(day));
      recordedDays++;
    }
  }
  if (recordedDays === 0) return { average: { ...ZERO_NUTRIENTS }, recordedDays };
  const average = { ...ZERO_NUTRIENTS };
  for (const key of NUTRIENT_KEYS) {
    average[key] = total[key] / recordedDays;
  }
  return { average, recordedDays };
}

export function evaluateAll(totals: Nutrients, targets: Nutrients): NutrientEvaluation[] {
  return NUTRIENT_KEYS.map((key) => evaluateNutrient(key, totals[key], targets));
}

// ── 日付ユーティリティ ──

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysToKey(key: string, days: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

export function formatDateKey(key: string): string {
  const d = parseDateKey(key);
  return `${d.getMonth() + 1}月${d.getDate()}日(${WEEKDAYS[d.getDay()]})`;
}

export function todayKey(): string {
  return toDateKey(new Date());
}
