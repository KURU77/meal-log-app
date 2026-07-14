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
 * Web(PWA)用: 画像を縮小してdata URLに変換する。
 * blob: URLはリロードで失効するため、縮小した画像データそのものを記録に保存する。
 * (localStorageの容量節約のため最大900px・JPEG品質0.6に落とす)
 */
async function downscaleToDataUrl(sourceUri: string, maxSize = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('canvas未対応'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.6));
    };
    img.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    img.src = sourceUri;
  });
}

/**
 * 撮影/選択した画像をアプリのDocumentsにコピーし、保存先URIを返す。
 * Webではファイルシステムが使えないため、縮小したdata URLとして保存する。
 */
export async function persistImage(sourceUri: string, prefix: string): Promise<string> {
  if (Platform.OS === 'web') {
    try {
      return await downscaleToDataUrl(sourceUri);
    } catch (e) {
      console.warn('画像の縮小に失敗しました', e);
      return sourceUri;
    }
  }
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
