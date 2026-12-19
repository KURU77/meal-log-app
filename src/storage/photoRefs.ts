import AsyncStorage from '@react-native-async-storage/async-storage';
import { PantryItem } from '../pantry/core';
import { AllRecords } from '../types';
import { dataUrlToBlob, isStoredPhoto, listPhotos, putPhoto, removePhotos } from './photoStore';

export const RECORDS_KEY = 'meal-log/records/v1';
export const PANTRY_KEY = 'meal-log/pantry-items/v1';

/** 写真を持つデータの保存キー */
export const PHOTO_KEYS = [RECORDS_KEY, PANTRY_KEY];

/** 保存データ(パース済み)から、写真欄を持つオブジェクトをすべて取り出す */
export function photoHolders(key: string, parsed: unknown): { photoUri: string | null }[] {
  if (key === RECORDS_KEY) {
    return Object.values(parsed as AllRecords).flatMap((day) =>
      Object.values(day).filter((meal) => !!meal)
    );
  }
  return key === PANTRY_KEY ? (parsed as PantryItem[]) : [];
}

/** 起動直後に撮った写真などを誤って消さないための猶予 */
const ORPHAN_GRACE_MS = 60 * 60 * 1000;

/**
 * Web版の起動時に1回、各データを読み込む前に実行する。
 * 1. 旧形式(記録JSONに埋め込まれた写真)をIndexedDBへ移し、localStorageを空ける
 * 2. どの記録からも使われていない写真を片付ける
 * 途中で失敗した写真は元の形式のまま残るので、失われることはない(次回起動時に再試行)。
 */
export async function prepareWebPhotos(): Promise<void> {
  const used = new Set<string>();
  let allRead = true;

  for (const key of PHOTO_KEYS) {
    try {
      const json = await AsyncStorage.getItem(key);
      if (json === null) {
        allRead = false;
        continue;
      }
      const parsed: unknown = JSON.parse(json);
      const holders = photoHolders(key, parsed);
      let moved = 0;
      try {
        for (const holder of holders) {
          if (!holder.photoUri?.startsWith('data:')) continue;
          holder.photoUri = await putPhoto(dataUrlToBlob(holder.photoUri));
          moved++;
        }
      } finally {
        // 途中で失敗しても、移し終えた分は反映する
        if (moved > 0) await AsyncStorage.setItem(key, JSON.stringify(parsed));
      }
      for (const holder of holders) {
        if (isStoredPhoto(holder.photoUri)) used.add(holder.photoUri);
      }
    } catch (e) {
      console.warn('写真の保存場所の移行に失敗しました', e);
      allRead = false;
    }
  }

  // 参照を全部確認できたときだけ片付ける
  if (!allRead) return;
  try {
    const limit = Date.now() - ORPHAN_GRACE_MS;
    const orphans = (await listPhotos()).filter((p) => !used.has(p.uri) && p.createdAt < limit);
    await removePhotos(orphans.map((p) => p.uri));
  } catch (e) {
    console.warn('不要な写真の片付けに失敗しました', e);
  }
}
