import { NutrientKey, Nutrients } from '../types';

// ── 個人プロフィール ──

export type Sex = 'male' | 'female';
export type AgeGroup = '18-29' | '30-49' | '50-64' | '65-74' | '75+';
export type ActivityLevel = 'low' | 'normal' | 'high';

export interface Profile {
  sex: Sex;
  ageGroup: AgeGroup;
  activityLevel: ActivityLevel;
}

export const DEFAULT_PROFILE: Profile = {
  sex: 'male',
  ageGroup: '30-49',
  activityLevel: 'normal',
};

export const SEX_LABELS: Record<Sex, string> = {
  male: '男性',
  female: '女性',
};

export const AGE_GROUPS: AgeGroup[] = ['18-29', '30-49', '50-64', '65-74', '75+'];

export const AGE_LABELS: Record<AgeGroup, string> = {
  '18-29': '18〜29歳',
  '30-49': '30〜49歳',
  '50-64': '50〜64歳',
  '65-74': '65〜74歳',
  '75+': '75歳以上',
};

export const ACTIVITY_LEVELS: ActivityLevel[] = ['low', 'normal', 'high'];

export const ACTIVITY_LABELS: Record<ActivityLevel, { label: string; desc: string }> = {
  low: { label: '低い', desc: '生活の大部分が座位' },
  normal: { label: 'ふつう', desc: '通勤・家事・軽い運動あり' },
  high: { label: '高い', desc: '立ち仕事や活発な運動習慣' },
};

// ── 目標値の計算(日本人の食事摂取基準を参考にした概算) ──

/** 身体活動レベル「ふつう」の推定エネルギー必要量(kcal/日) */
const ENERGY_NORMAL: Record<Sex, Record<AgeGroup, number>> = {
  male: { '18-29': 2650, '30-49': 2700, '50-64': 2600, '65-74': 2400, '75+': 2100 },
  female: { '18-29': 2000, '30-49': 2050, '50-64': 1950, '65-74': 1850, '75+': 1650 },
};

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  low: 0.87,
  normal: 1,
  high: 1.15,
};

const PROTEIN: Record<Sex, Record<AgeGroup, number>> = {
  male: { '18-29': 65, '30-49': 65, '50-64': 65, '65-74': 60, '75+': 60 },
  female: { '18-29': 50, '30-49': 50, '50-64': 50, '65-74': 50, '75+': 50 },
};

const FIBER: Record<Sex, Record<AgeGroup, number>> = {
  male: { '18-29': 21, '30-49': 21, '50-64': 21, '65-74': 20, '75+': 20 },
  female: { '18-29': 18, '30-49': 18, '50-64': 18, '65-74': 17, '75+': 17 },
};

const CALCIUM: Record<Sex, Record<AgeGroup, number>> = {
  male: { '18-29': 800, '30-49': 750, '50-64': 750, '65-74': 750, '75+': 700 },
  female: { '18-29': 650, '30-49': 650, '50-64': 650, '65-74': 650, '75+': 600 },
};

/** 女性18〜49歳は月経ありの推奨量 */
const IRON: Record<Sex, Record<AgeGroup, number>> = {
  male: { '18-29': 7.5, '30-49': 7.5, '50-64': 7.5, '65-74': 7.5, '75+': 7.0 },
  female: { '18-29': 10.5, '30-49': 10.5, '50-64': 6.5, '65-74': 6.0, '75+': 6.0 },
};

const VITAMIN_A: Record<Sex, Record<AgeGroup, number>> = {
  male: { '18-29': 850, '30-49': 900, '50-64': 900, '65-74': 850, '75+': 800 },
  female: { '18-29': 650, '30-49': 700, '50-64': 700, '65-74': 700, '75+': 650 },
};

const SALT_LIMIT: Record<Sex, number> = { male: 7.5, female: 6.5 };

export function computeTargets(profile: Profile): Nutrients {
  const energy =
    Math.round((ENERGY_NORMAL[profile.sex][profile.ageGroup] * ACTIVITY_FACTOR[profile.activityLevel]) / 50) * 50;
  return {
    energy,
    protein: PROTEIN[profile.sex][profile.ageGroup],
    fat: Math.round((energy * 0.25) / 9), // エネルギー比25%相当
    carbs: Math.round((energy * 0.575) / 4), // エネルギー比57.5%相当
    fiber: FIBER[profile.sex][profile.ageGroup],
    calcium: CALCIUM[profile.sex][profile.ageGroup],
    iron: IRON[profile.sex][profile.ageGroup],
    vitaminA: VITAMIN_A[profile.sex][profile.ageGroup],
    vitaminC: 100,
    vitaminD: 8.5,
    salt: SALT_LIMIT[profile.sex], // これは「上限」— 少ないほど良い
  };
}

/** 「摂りすぎ」を警告する栄養素(目標値が上限として扱われる) */
export const UPPER_LIMIT_KEYS: NutrientKey[] = ['salt'];

export type NutrientStatus = 'lack' | 'slightly-lack' | 'ok' | 'excess';

export interface NutrientEvaluation {
  key: NutrientKey;
  total: number;
  target: number;
  ratio: number; // total / target
  status: NutrientStatus;
}

export function evaluateNutrient(key: NutrientKey, total: number, targets: Nutrients): NutrientEvaluation {
  const target = targets[key];
  const ratio = target > 0 ? total / target : 0;
  let status: NutrientStatus;
  if (UPPER_LIMIT_KEYS.includes(key)) {
    status = ratio <= 1 ? 'ok' : 'excess';
  } else if (ratio < 0.7) {
    status = 'lack';
  } else if (ratio < 0.9) {
    status = 'slightly-lack';
  } else if (ratio <= 1.5) {
    status = 'ok';
  } else {
    status = 'excess';
  }
  return { key, total, target, ratio, status };
}
