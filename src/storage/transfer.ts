import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { PANTRY_KEY, PHOTO_KEYS, photoHolders, RECORDS_KEY } from './photoRefs';
import { blobToDataUrl, dataUrlToBlob, getPhoto, isStoredPhoto, putPhoto } from './photoStore';

/**
 * 端末間のデータ引継ぎ(エクスポート/インポート)。
 * 全データを1つのJSONファイルに書き出し、共有(AirDrop・ファイル保存など)して
 * 別の端末で読み込む。サーバーは使わない。
 * ※Gemini APIキーは安全のため引き継ぎ対象外(端末ごとに設定する)。
 */

const MARKER = 'meal-log-app-backup';
const EXPORT_VERSION = 1;

const EXPORT_KEYS = [
  RECORDS_KEY,
  PANTRY_KEY,
  'meal-log/pantry-history/v1',
  'meal-log/custom-foods/v1',
  'meal-log/custom-recipes/v1',
  'meal-log/profile/v1',
  'meal-log/photo-retention-days/v1',
];

interface BackupFile {
  app: string;
  version: number;
  exportedAt: string;
  data: Record<string, string>; // AsyncStorageの生の値
}

/** 端末内の写真をdata URLに変換(別端末でも表示できる形に)。変換不能なら null */
async function photoToPortableUri(uri: string | null): Promise<string | null> {
  if (!uri) return null;
  if (uri.startsWith('data:')) return uri;
  if (isStoredPhoto(uri)) {
    const blob = await getPhoto(uri);
    return blob ? blobToDataUrl(blob) : null;
  }
  if (uri.startsWith('file:')) {
    try {
      const base64 = await new File(uri).base64();
      return `data:image/jpeg;base64,${base64}`;
    } catch (e) {
      console.warn('写真の変換に失敗しました', e);
      return null;
    }
  }
  return null; // blob: などは引き継げない
}

async function makePhotosPortable(key: string, json: string, includePhotos: boolean): Promise<string> {
  const parsed: unknown = JSON.parse(json);
  // 共有シートは操作から時間が経つと開けなくなるため、まとめて並行に読み出す
  await Promise.all(
    photoHolders(key, parsed).map(async (holder) => {
      holder.photoUri = includePhotos ? await photoToPortableUri(holder.photoUri) : null;
    })
  );
  return JSON.stringify(parsed);
}

/** Web版の取り込み用: バックアップ内の写真をIndexedDBへ移し、参照に置き換える */
async function storeImportedPhotos(key: string, json: string): Promise<string> {
  const parsed: unknown = JSON.parse(json);
  for (const holder of photoHolders(key, parsed)) {
    holder.photoUri = holder.photoUri?.startsWith('data:')
      ? await putPhoto(dataUrlToBlob(holder.photoUri))
      : null;
  }
  return JSON.stringify(parsed);
}

/** 全データをバックアップJSON文字列にまとめる */
export async function buildBackupJson(includePhotos: boolean): Promise<string> {
  const data: Record<string, string> = {};
  for (const key of EXPORT_KEYS) {
    const value = await AsyncStorage.getItem(key);
    if (value !== null) data[key] = value;
  }
  for (const key of PHOTO_KEYS) {
    if (data[key]) data[key] = await makePhotosPortable(key, data[key], includePhotos);
  }
  const backup: BackupFile = {
    app: MARKER,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
  return JSON.stringify(backup);
}

function backupFileName(): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `meal-log-backup-${stamp}.json`;
}

/**
 * バックアップを書き出して共有/ダウンロードする。
 * @returns 実行した方法の説明(UI表示用)
 */
export async function exportBackup(includePhotos: boolean): Promise<string> {
  const json = await buildBackupJson(includePhotos);
  const name = backupFileName();

  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const file = new (globalThis as any).File([blob], name, { type: 'application/json' });
    const nav = navigator as Navigator & {
      canShare?: (data: { files: unknown[] }) => boolean;
      share?: (data: object) => Promise<void>;
    };
    if (nav.canShare && nav.share && nav.canShare({ files: [file] })) {
      // iPhoneのPWAでは共有シート(AirDrop・"ファイル"に保存など)が開く
      await nav.share({ files: [file], title: '自炊ごはん記録のバックアップ' });
      return '共有シートからAirDropや「ファイルに保存」を選んでください。';
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return 'バックアップファイルをダウンロードしました。';
  }

  // ネイティブ(Expo Go): キャッシュに書き出して共有シートを開く
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.write(json);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: '自炊ごはん記録のバックアップを共有',
  });
  return '共有先(AirDrop・ファイルに保存など)を選んでください。';
}

/** バックアップJSONを取り込み、取り込んだ項目数を返す。形式が不正なら例外 */
export async function applyBackupJson(jsonText: string): Promise<number> {
  let backup: BackupFile;
  try {
    backup = JSON.parse(jsonText) as BackupFile;
  } catch {
    throw new Error('ファイルの形式が正しくありません(JSONとして読めません)');
  }
  if (backup.app !== MARKER || typeof backup.data !== 'object' || backup.data === null) {
    throw new Error('このアプリのバックアップファイルではありません');
  }
  const entries: [string, string][] = [];
  for (const key of EXPORT_KEYS) {
    const value = backup.data[key];
    if (typeof value !== 'string') continue;
    // 写真の保存に失敗したら、今あるデータを書き換える前に例外で中断する
    const needsStore = Platform.OS === 'web' && PHOTO_KEYS.includes(key);
    entries.push([key, needsStore ? await storeImportedPhotos(key, value) : value]);
  }
  for (const [key, value] of entries) await AsyncStorage.setItem(key, value);
  const count = entries.length;
  if (count === 0) throw new Error('取り込めるデータがありませんでした');
  return count;
}

/** ファイル選択→取り込み。キャンセル時は null、成功時は取り込んだ項目数 */
export async function pickAndImportBackup(): Promise<number | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.length) return null;
  const uri = result.assets[0].uri;

  let text: string;
  if (Platform.OS === 'web') {
    text = await (await fetch(uri)).text();
  } else {
    text = await new File(uri).text();
  }
  return applyBackupJson(text);
}
