import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CustomRecipe } from '../logic/mealPlan';

const RECIPES_KEY = 'meal-log/custom-recipes/v1';

interface RecipesContextValue {
  recipes: CustomRecipe[];
  addRecipe: (recipe: Omit<CustomRecipe, 'id'>) => void;
  removeRecipe: (id: string) => void;
}

const RecipesContext = createContext<RecipesContextValue | null>(null);

export function RecipesProvider({ children }: { children: React.ReactNode }) {
  const [recipes, setRecipes] = useState<CustomRecipe[]>([]);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(RECIPES_KEY)
      .then((json) => {
        if (json) setRecipes(JSON.parse(json) as CustomRecipe[]);
      })
      .catch((e) => console.warn('マイ献立の読み込みに失敗しました', e))
      .finally(() => {
        loaded.current = true;
      });
  }, []);

  useEffect(() => {
    if (loaded.current) {
      AsyncStorage.setItem(RECIPES_KEY, JSON.stringify(recipes)).catch((e) =>
        console.warn('マイ献立の保存に失敗しました', e)
      );
    }
  }, [recipes]);

  const addRecipe = useCallback((recipe: Omit<CustomRecipe, 'id'>) => {
    setRecipes((prev) => [
      ...prev,
      { ...recipe, id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}` },
    ]);
  }, []);

  const removeRecipe = useCallback((id: string) => {
    setRecipes((prev) => prev.filter((r) => r.id !== id));
  }, []);

  return (
    <RecipesContext.Provider value={{ recipes, addRecipe, removeRecipe }}>
      {children}
    </RecipesContext.Provider>
  );
}

export function useRecipes(): RecipesContextValue {
  const ctx = useContext(RecipesContext);
  if (!ctx) throw new Error('useRecipes must be used within RecipesProvider');
  return ctx;
}
