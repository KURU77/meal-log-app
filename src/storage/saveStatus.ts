import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/**
 * 保存の成否を画面に伝えるための共通の書き込み口。
 * 保存に失敗したまま気づかず使い続けることがないよう、失敗中はApp側で警告を出す。
 */
const failedKeys = new Set<string>();
const listeners = new Set<() => void>();

export async function saveItem(key: string, value: string): Promise<void> {
  const failedBefore = failedKeys.size > 0;
  try {
    await AsyncStorage.setItem(key, value);
    failedKeys.delete(key);
  } catch (e) {
    console.warn(`保存に失敗しました: ${key}`, e);
    failedKeys.add(key);
  }
  if (failedKeys.size > 0 !== failedBefore) listeners.forEach((notify) => notify());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 保存に失敗したままのデータがあるか */
export function useSaveFailed(): boolean {
  const getSnapshot = () => failedKeys.size > 0;
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
