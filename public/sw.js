/* 自炊ごはん記録 Service Worker
 *
 * オフライン対応の方針:
 * - インストール時にアプリ本体(HTML/JS/アイコン/manifest)を「すべて」先読みキャッシュする。
 *   → 一度アプリを開いておけば、以降は完全オフラインでも起動できる。
 * - ビルドごとに固有IDが埋め込まれ、キャッシュ名が変わる = 新バージョンが確実に反映される。
 * - 下記2つのプレースホルダは scripts/postexport.mjs がビルド時に実際の値へ置換する。
 */
const VERSION = '__BUILD_ID__';
const CACHE = `meal-log-cache-${VERSION}`;
const PRECACHE = __PRECACHE_LIST__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // 1つでも失敗すると全体が失敗する addAll は使わず、個別に取得して確実性を上げる
      await Promise.all(
        PRECACHE.map(async (url) => {
          try {
            const res = await fetch(url, { cache: 'reload' });
            if (res.ok) await cache.put(url, res);
          } catch {
            /* 取得できなかったものは後で通信時に補完される */
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

/** アプリのトップページ(オフライン時の表示元) */
async function cachedIndex() {
  const cache = await caches.open(CACHE);
  return (await cache.match('./')) || (await cache.match('index.html')) || Response.error();
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // 同一オリジンのGETのみ扱う(Gemini APIなど外部通信はそのまま素通し。
  // オフライン時は通常どおり失敗し、アプリ側がデモ判定へフォールバックする)
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;

  // ページ遷移: ネットワーク優先(最新版を取得)、失敗したらキャッシュのトップページ
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          const cache = await caches.open(CACHE);
          cache.put('./', res.clone());
          return res;
        } catch {
          return cachedIndex();
        }
      })()
    );
    return;
  }

  // アセット: キャッシュ優先(オフラインでも即座に返る)+ 裏で最新版を取得して更新
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req);
      const fetching = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || fetching;
    })()
  );
});
