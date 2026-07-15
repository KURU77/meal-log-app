import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { NutrientEvaluation } from '../data/nutrientTargets';
import {
  MEAL_LABELS,
  MealType,
  NUTRIENT_KEYS,
  NUTRIENT_LABELS,
  NUTRIENT_UNITS,
  Nutrients,
  PlanMealType,
  RecordedFood,
  ZERO_NUTRIENTS,
} from '../types';
import { MealPhotoAnalyzer, MockAnalyzer } from './analyzer';
import { CustomRecipe, MealPlan, MealPlanner, MockMealPlanner, PlannedMeal } from './mealPlan';

/**
 * Google Gemini API(無料枠あり)との連携。
 * APIキーは https://aistudio.google.com/ で無料取得し、アプリの「設定」タブに貼り付ける。
 * キー未設定・通信失敗時は自動的にモック実装にフォールバックする。
 */

const GEMINI_MODEL = 'gemini-2.5-flash';

interface GeminiPart {
  text?: string;
  inline_data?: { mime_type: string; data: string };
}

async function callGemini(apiKey: string, parts: GeminiPart[]): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: { temperature: 0.6 },
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Gemini APIエラー: ${res.status} ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  const text: string =
    data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ??
    '';
  if (!text) throw new Error('Gemini APIの応答が空でした');
  return text;
}

/** 応答テキストからJSON部分を取り出してパースする(```json フェンス等に対応) */
function extractJson<T>(text: string): T {
  const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
  const firstBrace = cleaned.search(/[[{]/);
  if (firstBrace === -1) throw new Error('応答にJSONが含まれていません');
  const lastBrace = Math.max(cleaned.lastIndexOf('}'), cleaned.lastIndexOf(']'));
  return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
}

async function uriToBase64(uri: string): Promise<string> {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
      reader.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
      reader.readAsDataURL(blob);
    });
  }
  return await new File(uri).base64();
}

function sanitizeNutrients(raw: Partial<Record<string, unknown>> | undefined): Nutrients {
  const out = { ...ZERO_NUTRIENTS };
  if (!raw) return out;
  for (const key of NUTRIENT_KEYS) {
    const value = Number(raw[key]);
    out[key] = Number.isFinite(value) && value >= 0 ? value : 0;
  }
  return out;
}

// ── 写真からの具材・栄養素判定 ──

interface DetectedFoodJson {
  name?: string;
  servings?: number;
  nutrients?: Record<string, unknown>;
}

export class GeminiAnalyzer implements MealPhotoAnalyzer {
  constructor(private apiKey: string) {}

  async analyze(photoUri: string, mealType: MealType): Promise<RecordedFood[]> {
    const base64 = await uriToBase64(photoUri);
    const prompt = [
      `この${MEAL_LABELS[mealType]}の写真に写っている料理・食品をすべて特定してください。`,
      '各料理について、1人前あたりの栄養素の概算値(日本食品標準成分表ベース)を推定してください。',
      '以下の形式のJSON配列のみを出力してください。説明文・前置きは一切不要です。',
      '[{"name":"料理名(日本語)","servings":写真から推定した人前数(0.5刻みの数値),',
      '"nutrients":{"energy":kcal,"protein":g,"fat":g,"carbs":g,"fiber":g,"calcium":mg,"iron":mg,"vitaminA":マイクログラムRAE,"vitaminC":mg,"vitaminD":マイクログラム,"salt":g}}]',
      '食べ物が写っていない場合は [] を出力してください。',
    ].join('\n');

    const text = await callGemini(this.apiKey, [
      { inline_data: { mime_type: 'image/jpeg', data: base64 } },
      { text: prompt },
    ]);
    const parsed = extractJson<DetectedFoodJson[]>(text);
    if (!Array.isArray(parsed)) throw new Error('想定外の応答形式です');

    return parsed
      .filter((f) => typeof f.name === 'string' && f.name.trim().length > 0)
      .slice(0, 8)
      .map((f, i) => ({
        foodId: `gemini-${Date.now()}-${i}`,
        name: String(f.name).trim(),
        servings: Math.max(0.5, Math.round((Number(f.servings) || 1) * 2) / 2),
        nutrients: sanitizeNutrients(f.nutrients),
      }));
  }
}

// ── 献立提案 ──

interface PlanJson {
  summary?: string;
  usedExpiringFoods?: string[];
  meals?: Partial<Record<PlanMealType, { title?: string; items?: string[]; point?: string }>>;
}

export class GeminiMealPlanner implements MealPlanner {
  constructor(
    private apiKey: string,
    private customRecipes: CustomRecipe[] = []
  ) {}

  async suggest(
    date: string,
    evaluations: NutrientEvaluation[],
    expiringFoods: string[] = []
  ): Promise<MealPlan> {
    const lacking = evaluations.filter((e) => e.status === 'lack' || e.status === 'slightly-lack');
    const excess = evaluations.filter((e) => e.status === 'excess');

    const lines: string[] = [
      'あなたは日本の家庭向け管理栄養士です。1日分の自炊献立(朝食・昼食・夕食)を提案してください。',
      '',
      '## 直近1週間の栄養状況',
      lacking.length > 0
        ? `不足気味: ${lacking
            .map(
              (e) =>
                `${NUTRIENT_LABELS[e.key]}(目標の${Math.round(e.ratio * 100)}%、目標${e.target}${NUTRIENT_UNITS[e.key]})`
            )
            .join('、')}`
        : '不足している栄養素はありません。',
      excess.length > 0
        ? `過剰気味: ${excess.map((e) => NUTRIENT_LABELS[e.key]).join('、')}`
        : '',
      '',
    ];

    if (expiringFoods.length > 0) {
      lines.push(
        '## 賞味期限が近い在庫食材(できるだけ使い切る献立にする)',
        expiringFoods.join('、'),
        ''
      );
    }

    if (this.customRecipes.length > 0) {
      lines.push('## ユーザーのお気に入り献立(条件に合えば優先的に採用する)');
      for (const r of this.customRecipes) {
        lines.push(`- [${MEAL_LABELS[r.mealType]}] ${r.title}: ${r.items.join('・')}`);
      }
      lines.push('');
    }

    lines.push(
      '## 出力形式',
      '以下のJSONのみを出力してください。説明文・前置きは一切不要です。すべて日本語で書いてください。',
      '{"summary":"提案の狙いを2〜3文で(不足栄養素と期限の近い食材への言及を含める)",',
      '"usedExpiringFoods":["献立に使った期限が近い食材名"],',
      '"meals":{"breakfast":{"title":"献立名","items":["料理1","料理2"],"point":"この献立のねらいを1文で"},',
      '"lunch":{...同じ形式...},"dinner":{...同じ形式...}}}'
    );

    const text = await callGemini(this.apiKey, [{ text: lines.join('\n') }]);
    const parsed = extractJson<PlanJson>(text);

    const toMeal = (mealType: PlanMealType): PlannedMeal => {
      const m = parsed.meals?.[mealType];
      if (!m?.title) throw new Error(`${MEAL_LABELS[mealType]}の提案が取得できませんでした`);
      return {
        title: String(m.title),
        items: Array.isArray(m.items) ? m.items.map(String) : [],
        point: String(m.point ?? ''),
      };
    };

    return {
      date,
      meals: {
        breakfast: toMeal('breakfast'),
        lunch: toMeal('lunch'),
        dinner: toMeal('dinner'),
      },
      summary: String(parsed.summary ?? '献立を提案しました。'),
      usedExpiringFoods: Array.isArray(parsed.usedExpiringFoods)
        ? parsed.usedExpiringFoods.map(String)
        : [],
      generatedBy: 'gemini',
    };
  }
}

// ── ファクトリー(キーの有無で自動切替+失敗時フォールバック) ──

export function createAnalyzer(apiKey: string | null): MealPhotoAnalyzer {
  const mock = new MockAnalyzer();
  if (!apiKey) return mock;
  const gemini = new GeminiAnalyzer(apiKey);
  return {
    async analyze(photoUri, mealType) {
      try {
        return await gemini.analyze(photoUri, mealType);
      } catch (e) {
        console.warn('Gemini判定に失敗したためデモ判定に切り替えます', e);
        return mock.analyze(photoUri, mealType);
      }
    },
  };
}

export function createMealPlanner(
  apiKey: string | null,
  customRecipes: CustomRecipe[]
): MealPlanner {
  const mock = new MockMealPlanner(customRecipes);
  if (!apiKey) return mock;
  const gemini = new GeminiMealPlanner(apiKey, customRecipes);
  return {
    async suggest(date, evaluations, expiringFoods) {
      try {
        return await gemini.suggest(date, evaluations, expiringFoods);
      } catch (e) {
        console.warn('Gemini提案に失敗したためデモ提案に切り替えます', e);
        const plan = await mock.suggest(date, evaluations, expiringFoods);
        return {
          ...plan,
          summary: `${plan.summary}\n※Gemini APIへの接続に失敗したため、デモ提案を表示しています。APIキーと通信環境を確認してください。`,
        };
      }
    },
  };
}
