import { parseDateKey, todayKey } from '../logic/nutrition';

/** 在庫食材(食材管理アプリから移植) */
export interface PantryItem {
  id: string;
  name: string;
  expiryDate: string; // YYYY-MM-DD(賞味期限)
  genres: string[]; // GenreId[]
  memo: string;
  qty: number;
  photoUri: string | null;
  createdAt: number;
}

/** 食べ終わりの履歴 */
export interface EatenRecord {
  id: string;
  itemId: string;
  name: string;
  genres: string[];
  expiryDate: string;
  eatenAt: string; // YYYY-MM-DD
  eatenCount: number;
}

export interface Genre {
  id: string;
  label: string;
  emoji: string;
  color: string;
  bg: string;
}

export const PANTRY_GENRES: Genre[] = [
  { id: 'noodle', label: '麺類', emoji: '🍜', color: '#e8845a', bg: '#fff4ef' },
  { id: 'kit', label: '料理の素', emoji: '🧂', color: '#d4a017', bg: '#fffaed' },
  { id: 'ingredient', label: '食材', emoji: '🥦', color: '#4caf7d', bg: '#eef8f2' },
  { id: 'seasoning', label: '調味料', emoji: '🫙', color: '#8e6bbf', bg: '#f5f0ff' },
  { id: 'frozen', label: '冷凍', emoji: '🧊', color: '#4eadd6', bg: '#eef7fd' },
  { id: 'drink', label: '飲み物', emoji: '🧃', color: '#e06fa0', bg: '#fff0f6' },
  { id: 'soup', label: 'スープの素', emoji: '🍲', color: '#c0784a', bg: '#fdf3ec' },
  { id: 'protein', label: 'プロテイン', emoji: '💪', color: '#6b8dd6', bg: '#eef1fd' },
  { id: 'snack', label: 'お菓子', emoji: '🍫', color: '#d4679a', bg: '#fdf0f7' },
  { id: 'retort', label: 'レトルト', emoji: '🫙', color: '#7a9e7e', bg: '#eef5ef' },
  { id: 'ricekit', label: 'ご飯の素', emoji: '🍚', color: '#c8a84b', bg: '#fdf8ed' },
  { id: 'lunchside', label: '昼飯のお供', emoji: '🥢', color: '#e07b54', bg: '#fef2ed' },
];

export const GENRE_MAP: Record<string, Genre> = Object.fromEntries(
  PANTRY_GENRES.map((g) => [g.id, g])
);

export function primaryGenre(item: Pick<PantryItem, 'genres'>): Genre | null {
  return GENRE_MAP[item.genres[0]] ?? null;
}

// ── 賞味期限ステータス ──

export type ExpiryStatusKey = 'expired' | 'today' | 'soon' | 'ok';

export interface ExpiryStatus {
  key: ExpiryStatusKey;
  label: string;
  color: string;
  bg: string;
  diff: number; // 期限までの日数(負=超過)
}

const STATUS_DEFS: Record<ExpiryStatusKey, Omit<ExpiryStatus, 'diff'>> = {
  expired: { key: 'expired', label: '期限切れ', color: '#e74c3c', bg: '#fdf0f0' },
  today: { key: 'today', label: '今日まで', color: '#e67e22', bg: '#fef9f0' },
  soon: { key: 'soon', label: 'まもなく', color: '#f39c12', bg: '#fffbf0' },
  ok: { key: 'ok', label: '余裕あり', color: '#27ae60', bg: '#f0faf4' },
};

/** まもなく = 21日以内(元アプリと同じ基準) */
export function getExpiryStatus(expiryDate: string): ExpiryStatus {
  const today = parseDateKey(todayKey());
  const exp = parseDateKey(expiryDate);
  const diff = Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diff < 0) return { ...STATUS_DEFS.expired, diff };
  if (diff === 0) return { ...STATUS_DEFS.today, diff };
  if (diff <= 21) return { ...STATUS_DEFS.soon, diff };
  return { ...STATUS_DEFS.ok, diff };
}

export function diffLabel(diff: number): string {
  if (diff < 0) return `${Math.abs(diff)}日超過`;
  if (diff === 0) return '今日まで';
  return `あと${diff}日`;
}

export function sortByExpiry(items: PantryItem[]): PantryItem[] {
  return [...items].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
}
