import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { FoodItem } from '../types';

const FOODS_KEY = 'meal-log/custom-foods/v1';

/**
 * ユーザーが登録したオリジナル食品。
 * 食品ピッカーで内蔵データベースと一緒に表示され、食事記録に使える。
 * (記録には栄養素のスナップショットが保存されるため、後から食品を削除しても過去の記録は壊れない)
 */
interface FoodsContextValue {
  customFoods: FoodItem[];
  addFood: (input: Omit<FoodItem, 'id'>) => void;
  removeFood: (id: string) => void;
}

const FoodsContext = createContext<FoodsContextValue | null>(null);

export function FoodsProvider({ children }: { children: React.ReactNode }) {
  const [customFoods, setCustomFoods] = useState<FoodItem[]>([]);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(FOODS_KEY)
      .then((json) => {
        if (json) setCustomFoods(JSON.parse(json) as FoodItem[]);
      })
      .catch((e) => console.warn('オリジナル食品の読み込みに失敗しました', e))
      .finally(() => {
        loaded.current = true;
      });
  }, []);

  useEffect(() => {
    if (loaded.current) {
      AsyncStorage.setItem(FOODS_KEY, JSON.stringify(customFoods)).catch((e) =>
        console.warn('オリジナル食品の保存に失敗しました', e)
      );
    }
  }, [customFoods]);

  const addFood = useCallback((input: Omit<FoodItem, 'id'>) => {
    setCustomFoods((prev) => [
      { ...input, id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` },
      ...prev,
    ]);
  }, []);

  const removeFood = useCallback((id: string) => {
    setCustomFoods((prev) => prev.filter((f) => f.id !== id));
  }, []);

  return (
    <FoodsContext.Provider value={{ customFoods, addFood, removeFood }}>
      {children}
    </FoodsContext.Provider>
  );
}

export function useFoods(): FoodsContextValue {
  const ctx = useContext(FoodsContext);
  if (!ctx) throw new Error('useFoods must be used within FoodsProvider');
  return ctx;
}
