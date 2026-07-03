import { FoodItem, Nutrients } from '../types';

const n = (
  energy: number,
  protein: number,
  fat: number,
  carbs: number,
  fiber: number,
  calcium: number,
  iron: number,
  vitaminA: number,
  vitaminC: number,
  vitaminD: number,
  salt: number
): Nutrients => ({
  energy,
  protein,
  fat,
  carbs,
  fiber,
  calcium,
  iron,
  vitaminA,
  vitaminC,
  vitaminD,
  salt,
});

/**
 * 家庭料理・食材の栄養データベース(1人前あたりの概算値)。
 * 値は日本食品標準成分表を参考にした概算。
 */
export const FOOD_DATABASE: FoodItem[] = [
  // 主食
  { id: 'rice', name: 'ごはん(茶碗1杯)', category: '主食', nutrients: n(234, 3.8, 0.5, 53.4, 2.3, 5, 0.2, 0, 0, 0, 0) },
  { id: 'bread', name: '食パン(6枚切1枚)', category: '主食', nutrients: n(149, 5.3, 2.5, 27.8, 2.5, 13, 0.3, 0, 0, 0, 0.7) },
  { id: 'udon', name: 'うどん(1玉)', category: '主食', nutrients: n(210, 5.2, 0.8, 43.2, 2.6, 12, 0.4, 0, 0, 0, 0.6) },
  { id: 'soba', name: 'そば(1玉)', category: '主食', nutrients: n(224, 9.6, 1.9, 44.5, 5.8, 18, 1.6, 0, 0, 0, 0) },
  { id: 'pasta', name: 'パスタ(1人前)', category: '主食', nutrients: n(299, 10.3, 1.8, 60.6, 5.4, 14, 1.1, 1, 0, 0, 0.1) },
  { id: 'onigiri', name: 'おにぎり(1個)', category: '主食', nutrients: n(180, 3.2, 0.5, 40.2, 1.8, 4, 0.2, 0, 0, 0, 0.5) },

  // 主菜(肉)
  { id: 'grilled-chicken', name: '鶏の照り焼き', category: '主菜', nutrients: n(320, 24.5, 18.2, 8.5, 0.2, 12, 0.9, 45, 3, 0.4, 1.5) },
  { id: 'karaage', name: '鶏の唐揚げ(4個)', category: '主菜', nutrients: n(303, 19.8, 18.6, 12.5, 0.5, 10, 0.8, 40, 3, 0.3, 1.1) },
  { id: 'pork-ginger', name: '豚の生姜焼き', category: '主菜', nutrients: n(310, 19.5, 20.5, 8.2, 0.8, 15, 0.9, 8, 4, 0.2, 1.6) },
  { id: 'hamburg', name: 'ハンバーグ', category: '主菜', nutrients: n(385, 20.2, 24.8, 17.5, 1.2, 35, 2.1, 55, 4, 0.4, 1.8) },
  { id: 'beef-stirfry', name: '牛肉と野菜の炒め物', category: '主菜', nutrients: n(295, 17.8, 19.5, 10.2, 2.4, 32, 1.8, 180, 25, 0.1, 1.4) },
  { id: 'nikujaga', name: '肉じゃが', category: '主菜', nutrients: n(275, 12.5, 10.8, 32.5, 3.5, 25, 1.4, 15, 20, 0.1, 1.9) },

  // 主菜(魚)
  { id: 'grilled-salmon', name: '鮭の塩焼き', category: '主菜', nutrients: n(160, 22.5, 7.2, 0.2, 0, 18, 0.6, 12, 2, 25.6, 1.2) },
  { id: 'saba-miso', name: 'さばの味噌煮', category: '主菜', nutrients: n(280, 21.5, 15.8, 10.5, 0.8, 22, 1.8, 30, 1, 8.5, 1.8) },
  { id: 'grilled-mackerel', name: 'さんまの塩焼き', category: '主菜', nutrients: n(290, 17.5, 24.5, 0.1, 0, 30, 1.4, 15, 0, 14.5, 1.3) },
  { id: 'sashimi', name: '刺身盛り合わせ', category: '主菜', nutrients: n(140, 24.0, 4.2, 1.5, 0, 15, 1.1, 25, 2, 6.5, 0.9) },
  { id: 'buri-teriyaki', name: 'ぶりの照り焼き', category: '主菜', nutrients: n(255, 19.5, 15.2, 7.5, 0, 8, 1.2, 45, 2, 7.2, 1.4) },

  // 主菜(卵・大豆)
  { id: 'tamagoyaki', name: '卵焼き(2切)', category: '主菜', nutrients: n(130, 8.5, 8.2, 4.5, 0, 35, 1.2, 105, 0, 2.5, 0.8) },
  { id: 'fried-egg', name: '目玉焼き', category: '主菜', nutrients: n(110, 7.2, 8.5, 0.3, 0, 28, 1.0, 90, 0, 2.2, 0.4) },
  { id: 'natto', name: '納豆(1パック)', category: '主菜', nutrients: n(95, 8.3, 5.0, 6.1, 3.4, 45, 1.7, 0, 0, 0, 0.3) },
  { id: 'tofu-cold', name: '冷奴', category: '主菜', nutrients: n(85, 7.5, 5.2, 2.5, 0.6, 95, 1.2, 0, 0, 0, 0.5) },
  { id: 'mabo-tofu', name: '麻婆豆腐', category: '主菜', nutrients: n(275, 16.5, 18.5, 9.8, 1.5, 130, 2.2, 12, 3, 0.2, 2.2) },

  // 副菜
  { id: 'salad', name: 'グリーンサラダ', category: '副菜', nutrients: n(55, 1.2, 3.5, 5.2, 1.8, 25, 0.5, 120, 15, 0, 0.5) },
  { id: 'potato-salad', name: 'ポテトサラダ', category: '副菜', nutrients: n(165, 2.8, 10.5, 15.2, 1.9, 15, 0.4, 55, 18, 0.1, 0.8) },
  { id: 'hijiki', name: 'ひじきの煮物', category: '副菜', nutrients: n(85, 3.2, 3.8, 9.5, 3.2, 95, 1.9, 105, 1, 0, 1.2) },
  { id: 'kinpira', name: 'きんぴらごぼう', category: '副菜', nutrients: n(95, 1.8, 4.2, 13.5, 3.4, 35, 0.6, 115, 2, 0, 0.9) },
  { id: 'spinach-ohitashi', name: 'ほうれん草のおひたし', category: '副菜', nutrients: n(25, 2.5, 0.4, 3.2, 2.2, 40, 1.6, 280, 28, 0, 0.6) },
  { id: 'kabocha-nimono', name: 'かぼちゃの煮物', category: '副菜', nutrients: n(105, 1.8, 0.3, 24.5, 3.3, 18, 0.5, 265, 32, 0, 0.7) },
  { id: 'kimchi', name: 'キムチ', category: '副菜', nutrients: n(25, 1.5, 0.2, 4.5, 1.8, 25, 0.4, 45, 12, 0, 1.5) },
  { id: 'tomato', name: 'トマト(1個)', category: '副菜', nutrients: n(30, 1.1, 0.2, 7.1, 1.5, 11, 0.3, 68, 23, 0, 0) },
  { id: 'broccoli', name: 'ブロッコリー(茹で)', category: '副菜', nutrients: n(30, 3.5, 0.4, 4.3, 3.7, 33, 0.7, 60, 45, 0, 0) },

  // 汁物
  { id: 'miso-soup', name: '味噌汁', category: '汁物', nutrients: n(45, 3.0, 1.5, 5.5, 1.2, 35, 0.8, 10, 2, 0, 1.5) },
  { id: 'tonjiru', name: '豚汁', category: '汁物', nutrients: n(155, 8.5, 8.2, 12.5, 2.8, 45, 1.1, 95, 8, 0.2, 1.8) },
  { id: 'corn-soup', name: 'コーンスープ', category: '汁物', nutrients: n(140, 3.8, 6.5, 17.2, 1.4, 85, 0.4, 55, 3, 0.2, 1.1) },

  // 一品もの
  { id: 'curry-rice', name: 'カレーライス', category: '一品もの', nutrients: n(690, 17.5, 22.5, 105.2, 5.2, 45, 2.4, 95, 12, 0.3, 3.1) },
  { id: 'gyudon', name: '牛丼', category: '一品もの', nutrients: n(635, 20.5, 22.8, 88.5, 3.2, 25, 1.8, 8, 3, 0.1, 2.4) },
  { id: 'fried-rice', name: 'チャーハン', category: '一品もの', nutrients: n(520, 13.5, 18.2, 74.5, 2.5, 35, 1.2, 85, 5, 0.8, 2.2) },
  { id: 'ramen', name: 'ラーメン', category: '一品もの', nutrients: n(480, 18.5, 12.5, 72.5, 3.8, 45, 1.5, 25, 5, 0.3, 5.5) },
  { id: 'omurice', name: 'オムライス', category: '一品もの', nutrients: n(605, 18.2, 24.5, 76.5, 2.8, 65, 2.2, 195, 8, 2.8, 2.6) },
  { id: 'sandwich', name: 'サンドイッチ', category: '一品もの', nutrients: n(320, 12.5, 15.2, 33.5, 2.4, 55, 1.1, 85, 8, 0.5, 1.6) },

  // その他
  { id: 'yogurt', name: 'ヨーグルト(1カップ)', category: 'その他', nutrients: n(65, 3.8, 3.2, 5.2, 0, 130, 0, 35, 1, 0, 0.1) },
  { id: 'milk', name: '牛乳(コップ1杯)', category: 'その他', nutrients: n(126, 6.2, 7.1, 9.0, 0, 207, 0, 71, 2, 0.6, 0.2) },
  { id: 'banana', name: 'バナナ(1本)', category: 'その他', nutrients: n(84, 1.1, 0.2, 21.6, 1.1, 6, 0.3, 5, 16, 0, 0) },
  { id: 'apple', name: 'りんご(半分)', category: 'その他', nutrients: n(69, 0.3, 0.4, 18.4, 1.7, 4, 0.1, 2, 7, 0, 0) },
  { id: 'cheese', name: 'チーズ(1切)', category: 'その他', nutrients: n(59, 4.0, 4.5, 0.2, 0, 110, 0.1, 47, 0, 0, 0.5) },
  { id: 'egg-boiled', name: 'ゆで卵', category: 'その他', nutrients: n(76, 6.3, 5.2, 0.2, 0, 26, 0.9, 75, 0, 1.8, 0.2) },
];

export function findFood(id: string): FoodItem | undefined {
  return FOOD_DATABASE.find((f) => f.id === id);
}

export const FOOD_CATEGORIES = Array.from(new Set(FOOD_DATABASE.map((f) => f.category)));
