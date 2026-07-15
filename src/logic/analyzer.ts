import { FOOD_DATABASE } from '../data/foodDatabase';
import { MealType, RecordedFood } from '../types';

/**
 * 写真から具材・栄養素を推定する処理のインターフェース。
 * MockAnalyzer(デモ判定)と GeminiAnalyzer(無料のGemini API)の2実装があり、
 * src/logic/gemini.ts の createAnalyzer で切り替える。
 */
export interface MealPhotoAnalyzer {
  analyze(photoUri: string, mealType: MealType): Promise<RecordedFood[]>;
}

/** 文字列から決定的な擬似乱数シードを作る(同じ写真なら同じ判定結果になる) */
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 食事タイプごとの「それらしい」候補プール(食品DBのid) */
const MEAL_POOLS: Record<MealType, string[][]> = {
  breakfast: [
    ['rice', 'bread', 'onigiri'],
    ['natto', 'fried-egg', 'tamagoyaki', 'grilled-salmon', 'yogurt'],
    ['miso-soup', 'milk', 'banana', 'salad', 'tomato'],
  ],
  lunch: [
    ['pasta', 'udon', 'soba', 'fried-rice', 'sandwich', 'omurice', 'ramen', 'gyudon'],
    ['salad', 'potato-salad', 'tamagoyaki', 'karaage'],
    ['miso-soup', 'corn-soup', 'yogurt', 'tomato'],
  ],
  dinner: [
    ['rice', 'curry-rice'],
    ['grilled-chicken', 'pork-ginger', 'hamburg', 'saba-miso', 'grilled-salmon', 'nikujaga', 'mabo-tofu', 'buri-teriyaki', 'karaage'],
    ['salad', 'hijiki', 'kinpira', 'spinach-ohitashi', 'kabocha-nimono', 'broccoli', 'tofu-cold'],
    ['miso-soup', 'tonjiru'],
  ],
  snack: [
    ['yogurt', 'banana', 'apple', 'cheese', 'egg-boiled', 'milk', 'onigiri'],
  ],
};

/**
 * モック判定器。写真のURIをシードに、食事タイプに合った料理を2〜4品「検出」する。
 * 実際の画像認識は行わないが、UI・保存・栄養計算のフローを完成させるための実装。
 */
export class MockAnalyzer implements MealPhotoAnalyzer {
  async analyze(photoUri: string, mealType: MealType): Promise<RecordedFood[]> {
    // 実際のAPI呼び出しの体感に近づけるための擬似的な待ち時間
    await new Promise((resolve) => setTimeout(resolve, 1200));

    const rand = mulberry32(hashString(photoUri + mealType));
    const foods: RecordedFood[] = [];

    for (const pool of MEAL_POOLS[mealType]) {
      // 各プールから確率的に1品選ぶ(最初の2プールはほぼ必ず)
      const pick = foods.length < 2 ? true : rand() < 0.6;
      if (!pick) continue;
      const item = FOOD_DATABASE.find((f) => f.id === pool[Math.floor(rand() * pool.length)]);
      if (item && !foods.some((f) => f.foodId === item.id)) {
        foods.push({
          foodId: item.id,
          name: item.name,
          servings: 1,
          nutrients: item.nutrients,
        });
      }
    }
    return foods;
  }
}

// 本物のAI判定(Gemini API・無料枠)は src/logic/gemini.ts の GeminiAnalyzer を参照。
// APIキーの有無で自動的に切り替わる(createAnalyzer)。
