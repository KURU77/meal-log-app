export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

/** 献立提案の対象(間食は提案対象外) */
export type PlanMealType = 'breakfast' | 'lunch' | 'dinner';
export const PLAN_MEAL_TYPES: PlanMealType[] = ['breakfast', 'lunch', 'dinner'];

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: '朝食',
  lunch: '昼食',
  dinner: '夕食',
  snack: '間食',
};

/** 追跡する栄養素(1日分の集計単位) */
export interface Nutrients {
  energy: number; // kcal
  protein: number; // g
  fat: number; // g
  carbs: number; // g
  fiber: number; // g
  calcium: number; // mg
  iron: number; // mg
  vitaminA: number; // µg
  vitaminC: number; // mg
  vitaminD: number; // µg
  salt: number; // g
}

export type NutrientKey = keyof Nutrients;

export const NUTRIENT_KEYS: NutrientKey[] = [
  'energy',
  'protein',
  'fat',
  'carbs',
  'fiber',
  'calcium',
  'iron',
  'vitaminA',
  'vitaminC',
  'vitaminD',
  'salt',
];

export const NUTRIENT_LABELS: Record<NutrientKey, string> = {
  energy: 'エネルギー',
  protein: 'たんぱく質',
  fat: '脂質',
  carbs: '炭水化物',
  fiber: '食物繊維',
  calcium: 'カルシウム',
  iron: '鉄分',
  vitaminA: 'ビタミンA',
  vitaminC: 'ビタミンC',
  vitaminD: 'ビタミンD',
  salt: '食塩相当量',
};

export const NUTRIENT_UNITS: Record<NutrientKey, string> = {
  energy: 'kcal',
  protein: 'g',
  fat: 'g',
  carbs: 'g',
  fiber: 'g',
  calcium: 'mg',
  iron: 'mg',
  vitaminA: 'µg',
  vitaminC: 'mg',
  vitaminD: 'µg',
  salt: 'g',
};

export const ZERO_NUTRIENTS: Nutrients = {
  energy: 0,
  protein: 0,
  fat: 0,
  carbs: 0,
  fiber: 0,
  calcium: 0,
  iron: 0,
  vitaminA: 0,
  vitaminC: 0,
  vitaminD: 0,
  salt: 0,
};

/** 食品データベースの1項目(1人前あたりの栄養素) */
export interface FoodItem {
  id: string;
  name: string;
  category: string;
  nutrients: Nutrients;
}

/** 記録された食品(判定結果 or 手動追加。栄養素はスナップショット保存) */
export interface RecordedFood {
  foodId: string;
  name: string;
  servings: number; // 人前(0.5刻み)
  nutrients: Nutrients; // 1人前あたり
}

export interface MealRecord {
  date: string; // YYYY-MM-DD
  mealType: MealType;
  photoUri: string | null;
  foods: RecordedFood[];
  analyzedByAI: boolean;
  updatedAt: number;
}

/** 日付キー → 3食の記録 */
export type DayRecords = Partial<Record<MealType, MealRecord>>;
export type AllRecords = Record<string, DayRecords>;
