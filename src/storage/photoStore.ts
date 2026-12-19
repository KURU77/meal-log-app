/**
 * Web(PWA)用の写真置き場。IndexedDBに画像データを1枚ずつ保存する。
 *
 * 以前は写真をdata URLとして記録JSONに埋め込みlocalStorageへ保存していたが、
 * localStorageは全体で5MB前後しか使えず、上限に達すると写真だけでなく記録も含めて
 * 保存が丸ごと失敗していた。IndexedDBは端末の空き容量に応じて使える。
 *
 * 記録側には `idb:<id>` という参照だけを持たせる。
 * idは `<作成時刻>-<バイト数>-<乱数>`(36進数)。画像を読み込まずに枚数・容量・古さがわかる。
 */

const DB_NAME = 'meal-log-photos';
const STORE = 'photos';
const PREFIX = 'idb:';
const OPEN_TIMEOUT_MS = 5000;
const OPERATION_TIMEOUT_MS = 15000;

/** iOSのSafariはBlobの直接保存に不具合の前例があるため、ArrayBufferで保存する */
interface StoredPhoto {
  type: string;
  data: ArrayBuffer;
}

export function isStoredPhoto(uri: string | null | undefined): uri is `idb:${string}` {
  return !!uri && uri.startsWith(PREFIX);
}

/** IndexedDBが応答しないままになる場合に備え、待ち時間に上限を設ける */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('写真の保存領域が応答しません')), ms);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    const opening = withTimeout(
      new Promise<IDBDatabase>((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
          reject(new Error('IndexedDBが使えません'));
          return;
        }
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          // アプリが裏に回った間などに接続が切れたら、次回は開き直す
          db.onclose = () => {
            dbPromise = null;
          };
          db.onversionchange = () => {
            db.close();
            dbPromise = null;
          };
          resolve(db);
        };
      }),
      OPEN_TIMEOUT_MS
    );
    dbPromise = opening;
    opening.catch(() => {
      if (dbPromise === opening) dbPromise = null;
    });
  }
  return dbPromise;
}

/** 1つのトランザクションを実行し、書き込みの確定まで待って結果を返す */
async function runOnce<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> {
  const db = await openDb();
  return withTimeout(
    new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode, { durability: 'strict' });
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request ? request.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('写真の保存が中断されました'));
    }),
    OPERATION_TIMEOUT_MS
  );
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> {
  try {
    return await runOnce(mode, action);
  } catch (e) {
    // 容量不足は再試行しても変わらない。接続切れなどは開き直して1回だけやり直す
    if ((e as DOMException | null)?.name === 'QuotaExceededError') throw e;
    dbPromise = null;
    return runOnce(mode, action);
  }
}

let persistRequested = false;

/** 端末の容量が減ったときにブラウザが自動でデータを消さないよう依頼する */
function requestPersistence(): void {
  if (persistRequested) return;
  persistRequested = true;
  navigator.storage?.persist?.().catch(() => undefined);
}

/** 写真を保存し、記録に持たせる参照(`idb:...`)を返す */
export async function putPhoto(blob: Blob): Promise<string> {
  const data = await blob.arrayBuffer();
  const id = [
    Date.now().toString(36),
    data.byteLength.toString(36),
    Math.random().toString(36).slice(2, 10),
  ].join('-');
  const photo: StoredPhoto = { type: blob.type || 'image/jpeg', data };
  await run('readwrite', (store) => store.put(photo, id));
  requestPersistence();
  return PREFIX + id;
}

/** 参照から写真を取り出す。見つからなければ null */
export async function getPhoto(uri: string): Promise<Blob | null> {
  const photo = await run<StoredPhoto | undefined>('readonly', (store) =>
    store.get(uri.slice(PREFIX.length))
  );
  return photo ? new Blob([photo.data], { type: photo.type }) : null;
}

export async function removePhotos(uris: string[]): Promise<void> {
  if (uris.length === 0) return;
  await run('readwrite', (store) => {
    for (const uri of uris) store.delete(uri.slice(PREFIX.length));
  });
}

export interface StoredPhotoInfo {
  uri: string;
  createdAt: number;
  bytes: number;
}

/** 保存中の写真の一覧(画像データ自体は読み込まない) */
export async function listPhotos(): Promise<StoredPhotoInfo[]> {
  const keys = (await run('readonly', (store) => store.getAllKeys())) ?? [];
  return keys.map((key) => {
    const [time, size] = String(key).split('-');
    return { uri: PREFIX + key, createdAt: parseInt(time, 36), bytes: parseInt(size, 36) };
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',');
  const type = dataUrl.slice(5, comma).split(';')[0] || 'image/jpeg';
  const binary = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}
