import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AllRecords, MealRecord, MealType } from '../types';
import { deletePhoto, loadRecords, saveRecords } from './store';

interface RecordsContextValue {
  records: AllRecords;
  loading: boolean;
  upsertMeal: (record: MealRecord) => void;
  removeMeal: (date: string, mealType: MealType) => void;
}

const RecordsContext = createContext<RecordsContextValue | null>(null);

export function RecordsProvider({ children }: { children: React.ReactNode }) {
  const [records, setRecords] = useState<AllRecords>({});
  const [loading, setLoading] = useState(true);
  const loaded = useRef(false);

  useEffect(() => {
    loadRecords().then((data) => {
      setRecords(data);
      setLoading(false);
      loaded.current = true;
    });
  }, []);

  useEffect(() => {
    if (loaded.current) {
      saveRecords(records);
    }
  }, [records]);

  const upsertMeal = useCallback((record: MealRecord) => {
    setRecords((prev) => {
      const day = { ...(prev[record.date] ?? {}) };
      const old = day[record.mealType];
      if (old?.photoUri && old.photoUri !== record.photoUri) {
        deletePhoto(old);
      }
      day[record.mealType] = record;
      return { ...prev, [record.date]: day };
    });
  }, []);

  const removeMeal = useCallback((date: string, mealType: MealType) => {
    setRecords((prev) => {
      const day = { ...(prev[date] ?? {}) };
      deletePhoto(day[mealType]);
      delete day[mealType];
      return { ...prev, [date]: day };
    });
  }, []);

  return (
    <RecordsContext.Provider value={{ records, loading, upsertMeal, removeMeal }}>
      {children}
    </RecordsContext.Provider>
  );
}

export function useRecords(): RecordsContextValue {
  const ctx = useContext(RecordsContext);
  if (!ctx) throw new Error('useRecords must be used within RecordsProvider');
  return ctx;
}
