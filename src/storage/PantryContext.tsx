import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { todayKey } from '../logic/nutrition';
import { EatenRecord, PantryItem } from '../pantry/core';
import { PANTRY_KEY as ITEMS_KEY } from './photoRefs';
import { saveItem } from './saveStatus';
import { deleteImage } from './store';

const HISTORY_KEY = 'meal-log/pantry-history/v1';

interface PantryContextValue {
  items: PantryItem[];
  history: EatenRecord[];
  addItem: (input: Omit<PantryItem, 'id' | 'createdAt'>) => void;
  updateItem: (id: string, patch: Partial<PantryItem>) => void;
  removeItem: (id: string) => void;
  /** count個「食べた」— 在庫を減らし履歴に追加。在庫0で自動削除 */
  markEaten: (id: string, count: number) => void;
  /** 残りをすべて「廃棄」— 履歴に廃棄として追加し、在庫から外す */
  discardItem: (id: string) => void;
  deleteHistory: (historyId: string) => void;
}

const PantryContext = createContext<PantryContextValue | null>(null);

async function loadJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const json = await AsyncStorage.getItem(key);
    return json ? (JSON.parse(json) as T) : fallback;
  } catch (e) {
    console.warn('在庫データの読み込みに失敗しました', e);
    return fallback;
  }
}

export function PantryProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [history, setHistory] = useState<EatenRecord[]>([]);
  const loaded = useRef(false);

  useEffect(() => {
    Promise.all([
      loadJson<PantryItem[]>(ITEMS_KEY, []),
      loadJson<EatenRecord[]>(HISTORY_KEY, []),
    ]).then(([loadedItems, loadedHistory]) => {
      setItems(loadedItems);
      setHistory(loadedHistory);
      loaded.current = true;
    });
  }, []);

  useEffect(() => {
    if (loaded.current) {
      saveItem(ITEMS_KEY, JSON.stringify(items));
    }
  }, [items]);

  useEffect(() => {
    if (loaded.current) {
      saveItem(HISTORY_KEY, JSON.stringify(history));
    }
  }, [history]);

  const addItem = useCallback((input: Omit<PantryItem, 'id' | 'createdAt'>) => {
    const item: PantryItem = {
      ...input,
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      createdAt: Date.now(),
    };
    setItems((prev) => [...prev, item]);
  }, []);

  const updateItem = useCallback((id: string, patch: Partial<PantryItem>) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (patch.photoUri !== undefined && item.photoUri && patch.photoUri !== item.photoUri) {
          deleteImage(item.photoUri);
        }
        return { ...item, ...patch };
      })
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) deleteImage(target.photoUri);
      return prev.filter((i) => i.id !== id);
    });
  }, []);

  /** 在庫を減らして履歴に残す。requestedを省くと残りすべて */
  const consume = useCallback((id: string, discarded: boolean, requested?: number) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (!target) return prev;
      const count = requested ?? target.qty;
      const record: EatenRecord = {
        id: `${id}_${Date.now()}`,
        itemId: id,
        name: target.name,
        genres: target.genres,
        expiryDate: target.expiryDate,
        eatenAt: todayKey(),
        eatenCount: count,
        ...(discarded && { discarded }),
      };
      setHistory((h) => [...h, record]);
      const remaining = target.qty - count;
      if (remaining <= 0) {
        deleteImage(target.photoUri);
        return prev.filter((i) => i.id !== id);
      }
      return prev.map((i) => (i.id === id ? { ...i, qty: remaining } : i));
    });
  }, []);

  const markEaten = useCallback(
    (id: string, count: number) => consume(id, false, count),
    [consume]
  );

  const discardItem = useCallback((id: string) => consume(id, true), [consume]);

  const deleteHistory = useCallback((historyId: string) => {
    setHistory((prev) => prev.filter((r) => r.id !== historyId));
  }, []);

  return (
    <PantryContext.Provider
      value={{
        items,
        history,
        addItem,
        updateItem,
        removeItem,
        markEaten,
        discardItem,
        deleteHistory,
      }}
    >
      {children}
    </PantryContext.Provider>
  );
}

export function usePantry(): PantryContextValue {
  const ctx = useContext(PantryContext);
  if (!ctx) throw new Error('usePantry must be used within PantryProvider');
  return ctx;
}
