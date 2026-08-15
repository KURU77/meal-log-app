import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * オフライン状態を検知する(Web/PWAのみ)。
 * ネイティブ(Expo Go)では常にオンライン扱い — 記録・在庫・栄養計算はすべて
 * 端末内で完結するため、オフラインでも通常どおり利用できる。
 */
export function useIsOffline(): boolean {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const update = () => setOffline(!window.navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return offline;
}
