import { parseDateKey, toDateKey, todayKey } from '../logic/nutrition';

/** 在庫食材(食材管理アプリから移植) */
export interface PantryItem {
  id: string;
  name: string;
  expiryDate: string | null; // YYYY-MM-DD(賞味期限)。null=不明
  purchasedAt?: string | null; // YYYY-MM-DD(購入日)。未記録の旧データではundefined
  openedAt?: string | null; // YYYY-MM-DD(開封日)
  genres: string[]; // GenreId[]
  memo: string;
  qty: number;
  photoUri: string | null;
  createdAt: number;
}

/** 在庫が減った履歴(食べた、または廃棄した) */
export interface EatenRecord {
  id: string;
  itemId: string;
  name: string;
  genres: string[];
  expiryDate: string | null;
  eatenAt: string; // YYYY-MM-DD(廃棄の場合は廃棄した日)
  eatenCount: number;
  discarded?: boolean; // true=廃棄。旧データではundefined(=食べた)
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

/** まもなく = 21日以内(元アプリと同じ基準) */
export const SOON_DAYS = 21;

/** 賞味期限が不明な在庫の表示 */
export const UNKNOWN_EXPIRY = { label: '期限不明', color: '#7a6f60', bg: '#f3eee6' };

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

export function getExpiryStatus(expiryDate: string): ExpiryStatus {
  const diff = -daysSince(expiryDate);
  if (diff < 0) return { ...STATUS_DEFS.expired, diff };
  if (diff === 0) return { ...STATUS_DEFS.today, diff };
  if (diff <= SOON_DAYS) return { ...STATUS_DEFS.soon, diff };
  return { ...STATUS_DEFS.ok, diff };
}

export function diffLabel(diff: number): string {
  if (diff < 0) return `${Math.abs(diff)}日超過`;
  if (diff === 0) return '今日まで';
  return `あと${diff}日`;
}

/** 指定日から今日までの経過日数(未来の日付なら負) */
export function daysSince(dateKey: string): number {
  const ms = parseDateKey(todayKey()).getTime() - parseDateKey(dateKey).getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

/** 「開封から3日」「今日開封」 */
export function elapsedLabel(verb: string, dateKey: string): string {
  const days = daysSince(dateKey);
  return days <= 0 ? `今日${verb}` : `${verb}から${days}日`;
}

/** 期限が不明な在庫の古さの基準日。開封日 → 購入日 → 登録日の順に使う */
export function ageReference(item: PantryItem): { verb: string; date: string } {
  if (item.openedAt) return { verb: '開封', date: item.openedAt };
  if (item.purchasedAt) return { verb: '購入', date: item.purchasedAt };
  return { verb: '登録', date: toDateKey(new Date(item.createdAt)) };
}

type DatedItem = PantryItem & { expiryDate: string };

export function hasExpiry(item: PantryItem): item is DatedItem {
  return !!item.expiryDate;
}

/** 賞味期限がわかる在庫だけを、期限が近い順に返す */
export function sortByExpiry(items: PantryItem[]): DatedItem[] {
  return items.filter(hasExpiry).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
}

/** 賞味期限が不明な在庫だけを、古い順に返す */
export function sortUnknownByAge(items: PantryItem[]): PantryItem[] {
  return items
    .filter((i) => !hasExpiry(i))
    .sort((a, b) => ageReference(a).date.localeCompare(ageReference(b).date));
}
