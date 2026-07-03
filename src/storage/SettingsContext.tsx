import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { computeTargets, DEFAULT_PROFILE, Profile } from '../data/nutrientTargets';
import { Nutrients } from '../types';

const PROFILE_KEY = 'meal-log/profile/v1';
const GEMINI_KEY = 'meal-log/gemini-api-key/v1';

interface SettingsContextValue {
  profile: Profile;
  targets: Nutrients;
  updateProfile: (patch: Partial<Profile>) => void;
  /** Gemini APIキー(空文字=未設定=デモモード) */
  geminiApiKey: string;
  setGeminiApiKey: (key: string) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [geminiApiKey, setGeminiApiKeyState] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(PROFILE_KEY)
      .then((json) => {
        if (json) setProfile({ ...DEFAULT_PROFILE, ...(JSON.parse(json) as Profile) });
      })
      .catch((e) => console.warn('プロフィールの読み込みに失敗しました', e));
    AsyncStorage.getItem(GEMINI_KEY)
      .then((key) => {
        if (key) setGeminiApiKeyState(key);
      })
      .catch((e) => console.warn('APIキーの読み込みに失敗しました', e));
  }, []);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(next)).catch((e) =>
        console.warn('プロフィールの保存に失敗しました', e)
      );
      return next;
    });
  }, []);

  const setGeminiApiKey = useCallback((key: string) => {
    const trimmed = key.trim();
    setGeminiApiKeyState(trimmed);
    AsyncStorage.setItem(GEMINI_KEY, trimmed).catch((e) =>
      console.warn('APIキーの保存に失敗しました', e)
    );
  }, []);

  const targets = useMemo(() => computeTargets(profile), [profile]);

  return (
    <SettingsContext.Provider
      value={{ profile, targets, updateProfile, geminiApiKey, setGeminiApiKey }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}
