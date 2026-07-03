import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { AllRecords, MealRecord, MealType } from '../types';

const RECORDS_KEY = 'meal-log/records/v1';

/**
 * 記録データはAsyncStorage、写真はアプリのDocumentsフォルダに保存する。
 * どちらも端末ローカルの領域で、iPhoneでは「設定 > 一般 > iPhoneストレージ」の
 * アプリ使用容量として表示される。
 */

export async function loadRecords(): Promise<AllRecords> {
  try {
    const json = await AsyncStorage.getItem(RECORDS_KEY);
    return json ? (JSON.parse(json) as AllRecords) : {};
  } catch (e) {
    console.warn('記録の読み込みに失敗しました', e);
    return {};
  }
}

export async function saveRecords(records: AllRecords): Promise<void> {
  try {
    await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch (e) {
    console.warn('記録の保存に失敗しました', e);
  }
}

function photosDirectory(): Directory {
  return new Directory(Paths.document, 'meal-photos');
}

/**
 * 撮影/選択した画像をアプリのDocumentsにコピーし、保存先URIを返す。
 * Webではファイルシステムが使えないため元のURIをそのまま使う。
 */
export async function persistImage(sourceUri: string, prefix: string): Promise<string> {
  if (Platform.OS === 'web') return sourceUri;
  try {
    const dir = photosDirectory();
    if (!dir.exists) dir.create({ intermediates: true });
    const ext = sourceUri.includes('.') ? sourceUri.slice(sourceUri.lastIndexOf('.')) : '.jpg';
    const dest = new File(dir, `${prefix}_${Date.now()}${ext}`);
    new File(sourceUri).copy(dest);
    return dest.uri;
  } catch (e) {
    console.warn('写真の保存に失敗しました', e);
    return sourceUri;
  }
}

export async function persistPhoto(sourceUri: string, date: string, mealType: MealType): Promise<string> {
  return persistImage(sourceUri, `${date}_${mealType}`);
}

/** 保存済み画像ファイルを削除する(差し替え・記録削除時) */
export function deleteImage(uri: string | null | undefined): void {
  if (!uri || Platform.OS === 'web') return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch (e) {
    console.warn('写真の削除に失敗しました', e);
  }
}

export function deletePhoto(record: MealRecord | undefined): void {
  deleteImage(record?.photoUri);
}
