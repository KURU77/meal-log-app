import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { AllRecords, MealRecord, MealType } from '../types';
import { RECORDS_KEY } from './photoRefs';
import { blobToDataUrl, isStoredPhoto, putPhoto, removePhotos } from './photoStore';
import { saveItem } from './saveStatus';

/**
 * 記録データはAsyncStorage、写真はアプリのDocumentsフォルダ(WebではIndexedDB)に保存する。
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
  await saveItem(RECORDS_KEY, JSON.stringify(records));
}

function photosDirectory(): Directory {
  return new Directory(Paths.document, 'meal-photos');
}

/**
 * Web(PWA)用: 画像を縮小してJPEGに変換する(最大900px・品質0.6)。
 * 元の写真は1枚で数MBあるため、表示とAI判定に十分な大きさまで落として保存する。
 */
async function downscaleToJpeg(sourceUri: string, maxSize = 900): Promise<Blob> {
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
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('画像の変換に失敗しました'))),
        'image/jpeg',
        0.6
      );
    };
    img.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    img.src = sourceUri;
  });
}

/**
 * 撮影/選択した画像をアプリのDocumentsにコピーし、保存先URIを返す。
 * Webでは縮小してIndexedDBに保存する。画像として読み込めない場合は例外を投げる。
 */
export async function persistImage(sourceUri: string, prefix: string): Promise<string> {
  if (Platform.OS === 'web') {
    const jpeg = await downscaleToJpeg(sourceUri);
    try {
      return await putPhoto(jpeg);
    } catch (e) {
      // IndexedDBが使えない環境では記録に埋め込む(容量超過時はsaveItemが警告を出す)
      console.warn('写真の保存領域が使えないため、記録に埋め込みます', e);
      return blobToDataUrl(jpeg);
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
  if (!uri) return;
  if (Platform.OS === 'web') {
    if (isStoredPhoto(uri)) {
      removePhotos([uri]).catch((e) => console.warn('写真の削除に失敗しました', e));
    }
    return;
  }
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
