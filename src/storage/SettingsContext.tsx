import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { computeTargets, DEFAULT_PROFILE, Profile } from '../data/nutrientTargets';
import { Nutrients } from '../types';

const PROFILE_KEY = 'meal-log/profile/v1';
const RETENTION_KEY = 'meal-log/photo-retention-days/v1';
// APIキー: ネイティブでは端末の暗号化領域(iOS Keychain / Android Keystore)に保存。
// SecureStoreのキー名は英数字と ._- のみ許可のため別形式。
const GEMINI_SECURE_KEY = 'meal-log.gemini-api-key';
const GEMINI_LEGACY_KEY = 'meal-log/gemini-api-key/v1'; // 旧: AsyncStorage(平文)

async function loadApiKey(): Promise<string> {
  if (Platform.OS === 'web') {
    return (await AsyncStorage.getItem(GEMINI_LEGACY_KEY)) ?? '';
  }
  const secure = await SecureStore.getItemAsync(GEMINI_SECURE_KEY);
  if (secure) return secure;
  // 旧保存場所からの移行(平文保存されていたキーをKeychainへ移す)
  const legacy = await AsyncStorage.getItem(GEMINI_LEGACY_KEY);
  if (legacy) {
    await SecureStore.setItemAsync(GEMINI_SECURE_KEY, legacy);
    await AsyncStorage.removeItem(GEMINI_LEGACY_KEY);
    return legacy;
  }
  return '';
}

async function saveApiKey(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (key) await AsyncStorage.setItem(GEMINI_LEGACY_KEY, key);
    else await AsyncStorage.removeItem(GEMINI_LEGACY_KEY);
    return;
  }
  if (key) await SecureStore.setItemAsync(GEMINI_SECURE_KEY, key);
  else await SecureStore.deleteItemAsync(GEMINI_SECURE_KEY);
}

interface SettingsContextValue {
  profile: Profile;
  targets: Nutrients;
  updateProfile: (patch: Partial<Profile>) => void;
  /** Gemini APIキーが設定されているか(キー本体はUIに出さない) */
  hasGeminiKey: boolean;
  /** キー末尾4文字(確認用) */
  geminiKeyHint: string;
  /** API呼び出し用(内部利用) */
  geminiApiKey: string;
  setGeminiApiKey: (key: string) => void;
  /** 写真の自動整理: 保存日数(null=整理しない) */
  photoRetentionDays: number | null;
  setPhotoRetentionDays: (days: number | null) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [geminiApiKey, setGeminiApiKeyState] = useState('');
  const [photoRetentionDays, setRetentionState] = useState<number | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(PROFILE_KEY)
      .then((json) => {
        if (json) setProfile({ ...DEFAULT_PROFILE, ...(JSON.parse(json) as Profile) });
      })
      .catch((e) => console.warn('プロフィールの読み込みに失敗しました', e));
    loadApiKey()
      .then(setGeminiApiKeyState)
      .catch((e) => console.warn('APIキーの読み込みに失敗しました', e));
    AsyncStorage.getItem(RETENTION_KEY)
      .then((v) => {
        if (v !== null) setRetentionState(v === 'null' ? null : Number(v));
      })
      .catch((e) => console.warn('写真整理設定の読み込みに失敗しました', e));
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
    saveApiKey(trimmed).catch((e) => console.warn('APIキーの保存に失敗しました', e));
  }, []);

  const setPhotoRetentionDays = useCallback((days: number | null) => {
    setRetentionState(days);
    AsyncStorage.setItem(RETENTION_KEY, days === null ? 'null' : String(days)).catch((e) =>
      console.warn('写真整理設定の保存に失敗しました', e)
    );
  }, []);

  const targets = useMemo(() => computeTargets(profile), [profile]);

  return (
    <SettingsContext.Provider
      value={{
        profile,
        targets,
        updateProfile,
        hasGeminiKey: geminiApiKey.length > 0,
        geminiKeyHint: geminiApiKey.length >= 4 ? geminiApiKey.slice(-4) : '',
        geminiApiKey,
        setGeminiApiKey,
        photoRetentionDays,
        setPhotoRetentionDays,
      }}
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
