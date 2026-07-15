import { NutrientEvaluation } from '../data/nutrientTargets';
import { NUTRIENT_LABELS, NutrientKey, PlanMealType } from '../types';

export interface PlannedMeal {
  title: string;
  items: string[];
  point: string; // この献立のねらい
}

export interface MealPlan {
  date: string;
  meals: Record<PlanMealType, PlannedMeal>;
  summary: string; // 提案全体の説明
  usedExpiringFoods: string[]; // 献立に取り入れた期限が近い在庫食材
  generatedBy: 'mock' | 'gemini';
}

/** ユーザーが登録したオリジナル献立(提案対象は朝食・昼食・夕食) */
export interface CustomRecipe {
  id: string;
  mealType: PlanMealType;
  title: string;
  items: string[];
  point: string;
  richIn: NutrientKey[]; // 補える栄養素(任意)
}

/**
 * 献立提案のインターフェース。
 * MockMealPlanner(ルールベース)と GeminiMealPlanner(無料のGemini API)の
 * 2実装があり、src/logic/gemini.ts の createMealPlanner で切り替える。
 */
export interface MealPlanner {
  suggest(
    date: string,
    deficiencies: NutrientEvaluation[],
    expiringFoods?: string[]
  ): Promise<MealPlan>;
}

interface RecipeCandidate {
  title: string;
  items: string[];
  point: string;
  richIn: NutrientKey[];
  isCustom?: boolean; // ユーザーのオリジナル献立
}

const BREAKFAST_CANDIDATES: RecipeCandidate[] = [
  { title: '和朝食セット', items: ['ごはん', '鮭の塩焼き', 'ほうれん草のおひたし', '味噌汁'], point: 'ビタミンDと鉄分がしっかり摂れる定番の和朝食', richIn: ['vitaminD', 'iron', 'protein'] },
  { title: '納豆卵かけごはん', items: ['ごはん', '納豆', '卵', '味噌汁', 'トマト'], point: '手軽にたんぱく質と食物繊維をチャージ', richIn: ['protein', 'fiber'] },
  { title: '洋風モーニング', items: ['トースト', '目玉焼き', 'グリーンサラダ', 'ヨーグルト', '牛乳'], point: 'カルシウムとビタミンAを朝から補給', richIn: ['calcium', 'vitaminA'] },
  { title: 'フルーツヨーグルト朝食', items: ['トースト', 'バナナ', 'ヨーグルト', 'チーズ'], point: 'カルシウム・ビタミンC中心の軽めの朝食', richIn: ['calcium', 'vitaminC'] },
];

const LUNCH_CANDIDATES: RecipeCandidate[] = [
  { title: '彩り野菜パスタ', items: ['トマトとブロッコリーのパスタ', 'グリーンサラダ'], point: 'ビタミンCと食物繊維を昼にまとめて', richIn: ['vitaminC', 'fiber'] },
  { title: '鶏むね肉のさっぱり定食', items: ['ごはん', '蒸し鶏のポン酢がけ', 'きんぴらごぼう', '味噌汁'], point: '低脂質・高たんぱくで午後も軽やか', richIn: ['protein', 'fiber'] },
  { title: '具だくさんうどん', items: ['卵と野菜のうどん', 'ほうれん草のおひたし'], point: '鉄分とビタミンAを麺で手軽に', richIn: ['iron', 'vitaminA'] },
  { title: 'そば定食', items: ['ざるそば', '卵焼き', 'かぼちゃの煮物'], point: '食物繊維とビタミンAをバランスよく', richIn: ['fiber', 'vitaminA'] },
];

const DINNER_CANDIDATES: RecipeCandidate[] = [
  { title: '焼き魚定食', items: ['ごはん', 'さばの味噌煮', 'ひじきの煮物', '豚汁'], point: 'ビタミンD・カルシウム・鉄分を一気にカバー', richIn: ['vitaminD', 'calcium', 'iron'] },
  { title: '肉じゃが定食', items: ['ごはん', '肉じゃが', 'ほうれん草のおひたし', '味噌汁'], point: '鉄分と食物繊維をやさしい和食で', richIn: ['iron', 'fiber'] },
  { title: '鶏の照り焼きプレート', items: ['ごはん', '鶏の照り焼き', 'ブロッコリーのサラダ', 'コーンスープ'], point: 'たんぱく質とビタミンCをしっかり確保', richIn: ['protein', 'vitaminC'] },
  { title: '麻婆豆腐定食', items: ['ごはん', '麻婆豆腐', 'キムチ', '中華スープ'], point: 'カルシウムとたんぱく質を大豆製品から', richIn: ['calcium', 'protein'] },
  { title: 'ぶり照り定食', items: ['ごはん', 'ぶりの照り焼き', 'かぼちゃの煮物', '味噌汁'], point: 'ビタミンDとビタミンAを夕食で補う', richIn: ['vitaminD', 'vitaminA'] },
];

/** 候補の料理名・具材に、期限が近い在庫食材の名前が含まれるものを返す */
function matchedExpiringFoods(candidate: RecipeCandidate, expiringFoods: string[]): string[] {
  const texts = [candidate.title, ...candidate.items];
  return expiringFoods.filter((food) =>
    texts.some((t) => t.includes(food) || (food.length >= 2 && food.includes(t)))
  );
}

function pickBest(
  candidates: RecipeCandidate[],
  lackKeys: NutrientKey[],
  expiringFoods: string[],
  seed: number
): { recipe: RecipeCandidate; usedFoods: string[] } {
  let best = candidates[seed % candidates.length];
  let bestUsed: string[] = [];
  let bestScore = -1;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[(i + seed) % candidates.length];
    const used = matchedExpiringFoods(c, expiringFoods);
    // 期限が近い食材を使える献立を最優先(1食材=不足栄養素2つ分の重み)。
    // ユーザーのオリジナル献立は同点なら優先されるよう+1。
    const score =
      c.richIn.filter((k) => lackKeys.includes(k)).length +
      used.length * 2 +
      (c.isCustom ? 1 : 0);
    if (score > bestScore) {
      best = c;
      bestUsed = used;
      bestScore = score;
    }
  }
  return { recipe: best, usedFoods: bestUsed };
}

function toCandidate(recipe: CustomRecipe): RecipeCandidate {
  return {
    title: recipe.title,
    items: recipe.items,
    point: recipe.point || 'あなたのオリジナル献立',
    richIn: recipe.richIn,
    isCustom: true,
  };
}

/** 直近の不足栄養素を補い、期限が近い在庫食材を優先して使うルールベースのモック実装 */
export class MockMealPlanner implements MealPlanner {
  constructor(private customRecipes: CustomRecipe[] = []) {}

  async suggest(
    date: string,
    evaluations: NutrientEvaluation[],
    expiringFoods: string[] = []
  ): Promise<MealPlan> {
    await new Promise((resolve) => setTimeout(resolve, 800));

    const lacking = evaluations
      .filter((e) => e.status === 'lack' || e.status === 'slightly-lack')
      .sort((a, b) => a.ratio - b.ratio);
    const lackKeys = lacking.map((e) => e.key);
    const seed = date.split('-').reduce((acc, part) => acc + Number(part), 0);

    const customFor = (mealType: PlanMealType) =>
      this.customRecipes.filter((r) => r.mealType === mealType).map(toCandidate);

    const breakfast = pickBest(
      [...customFor('breakfast'), ...BREAKFAST_CANDIDATES],
      lackKeys,
      expiringFoods,
      seed
    );
    const lunch = pickBest(
      [...customFor('lunch'), ...LUNCH_CANDIDATES],
      lackKeys,
      expiringFoods,
      seed + 1
    );
    const dinner = pickBest(
      [...customFor('dinner'), ...DINNER_CANDIDATES],
      lackKeys,
      expiringFoods,
      seed + 2
    );

    const usedExpiringFoods = Array.from(
      new Set([...breakfast.usedFoods, ...lunch.usedFoods, ...dinner.usedFoods])
    );

    const parts: string[] = [];
    if (lacking.length > 0) {
      parts.push(
        `直近の記録では ${lacking
          .slice(0, 3)
          .map((e) => NUTRIENT_LABELS[e.key])
          .join('・')} が不足気味です。これらを補える献立を選びました。`
      );
    } else {
      parts.push('直近の栄養バランスは良好です。バランスを維持できる献立を提案します。');
    }
    if (usedExpiringFoods.length > 0) {
      parts.push(`賞味期限が近い「${usedExpiringFoods.join('」「')}」を使う献立を優先しています。`);
    } else if (expiringFoods.length > 0) {
      parts.push(
        `※期限が近い在庫(${expiringFoods.slice(0, 3).join('・')}${expiringFoods.length > 3 ? ' など' : ''})に合う献立が見つからなかったため、優先的に使い切ることをおすすめします。`
      );
    }

    return {
      date,
      meals: {
        breakfast: { ...breakfast.recipe },
        lunch: { ...lunch.recipe },
        dinner: { ...dinner.recipe },
      },
      summary: parts.join('\n'),
      usedExpiringFoods,
      generatedBy: 'mock',
    };
  }
}

// 実際に使う提案器の生成は src/logic/gemini.ts の createMealPlanner を参照
// (Gemini APIキーが設定されていればAI提案、なければこのモック実装)
