import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { addDaysToKey, todayKey } from './src/logic/nutrition';
import CalendarScreen from './src/screens/CalendarScreen';
import NutritionScreen from './src/screens/NutritionScreen';
import PantryScreen from './src/screens/PantryScreen';
import PlanScreen from './src/screens/PlanScreen';
import RecordScreen from './src/screens/RecordScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { FoodsProvider } from './src/storage/FoodsContext';
import { PantryProvider } from './src/storage/PantryContext';
import { prepareWebPhotos } from './src/storage/photoRefs';
import { RecipesProvider } from './src/storage/RecipesContext';
import { RecordsProvider, useRecords } from './src/storage/RecordsContext';
import { useSaveFailed } from './src/storage/saveStatus';
import { SettingsProvider, useSettings } from './src/storage/SettingsContext';
import { COLORS } from './src/theme';
import { useIsOffline } from './src/utils/useOnlineStatus';

type Tab = 'record' | 'pantry' | 'calendar' | 'nutrition' | 'plan' | 'settings';

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'record', label: '記録', icon: '🍚' },
  { key: 'pantry', label: '在庫', icon: '🧺' },
  { key: 'calendar', label: '履歴', icon: '📅' },
  { key: 'nutrition', label: '栄養', icon: '📊' },
  { key: 'plan', label: '献立', icon: '✨' },
  { key: 'settings', label: '設定', icon: '⚙️' },
];

function Main() {
  const { loading, cleanupPhotosBefore } = useRecords();
  const { photoRetentionDays } = useSettings();
  const isOffline = useIsOffline();
  const saveFailed = useSaveFailed();
  const [tab, setTab] = useState<Tab>('record');
  const [recordDate, setRecordDate] = useState(todayKey());
  const cleanupDone = useRef(false);

  // 古い写真の自動整理(アプリ起動時に1回。栄養記録は残し写真だけ削除)
  useEffect(() => {
    if (loading || cleanupDone.current || photoRetentionDays === null) return;
    cleanupDone.current = true;
    const cutoff = addDaysToKey(todayKey(), -photoRetentionDays);
    const count = cleanupPhotosBefore(cutoff);
    if (count > 0) {
      console.log(`保存期間(${photoRetentionDays}日)を過ぎた写真を${count}枚整理しました`);
    }
  }, [loading, photoRetentionDays, cleanupPhotosBefore]);

  const openRecordAt = (date: string) => {
    setRecordDate(date);
    setTab('record');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.appTitle}>自炊ごはん記録</Text>
      </View>
      {saveFailed && (
        <View style={styles.saveFailedBar}>
          <Text style={styles.saveFailedText}>
            ⚠️ 保存できていない変更があります。このまま閉じると消えます。不要な写真を削除して空きを作ってください。
          </Text>
        </View>
      )}
      {isOffline && (
        <View style={styles.offlineBar}>
          <Text style={styles.offlineText}>
            📶 オフラインです — 記録・在庫・栄養チェックはこのまま使えます(AI判定・AI献立のみ休止)
          </Text>
        </View>
      )}
      <View style={styles.content}>
        {loading ? (
          <View style={styles.loadingWrap}>
            <Text style={styles.loadingText}>読み込み中…</Text>
          </View>
        ) : (
          <>
            {tab === 'record' && <RecordScreen date={recordDate} onChangeDate={setRecordDate} />}
            {tab === 'pantry' && <PantryScreen />}
            {tab === 'calendar' && <CalendarScreen onSelectDate={openRecordAt} />}
            {tab === 'nutrition' && <NutritionScreen />}
            {tab === 'plan' && <PlanScreen />}
            {tab === 'settings' && <SettingsScreen />}
          </>
        )}
      </View>
      <View style={styles.tabBar}>
        {TABS.map((t) => (
          <TouchableOpacity key={t.key} style={styles.tabButton} onPress={() => setTab(t.key)}>
            <Text style={styles.tabIcon}>{t.icon}</Text>
            <Text style={[styles.tabLabel, tab === t.key && styles.tabLabelActive]}>{t.label}</Text>
            {tab === t.key && <View style={styles.tabIndicator} />}
          </TouchableOpacity>
        ))}
      </View>
      <StatusBar style="dark" />
    </SafeAreaView>
  );
}

export default function App() {
  // Web版は、記録を読み込む前に写真の保存場所を整える(旧形式からの引っ越しと片付け)
  const [ready, setReady] = useState(Platform.OS !== 'web');
  useEffect(() => {
    if (Platform.OS === 'web') prepareWebPhotos().finally(() => setReady(true));
  }, []);

  if (!ready) {
    return (
      <View style={[styles.safe, styles.loadingWrap]}>
        <Text style={styles.loadingText}>読み込み中…</Text>
      </View>
    );
  }

  return (
    <SettingsProvider>
      <RecordsProvider>
        <PantryProvider>
          <RecipesProvider>
            <FoodsProvider>
              <Main />
            </FoodsProvider>
          </RecipesProvider>
        </PantryProvider>
      </RecordsProvider>
    </SettingsProvider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 4,
    alignItems: 'center',
  },
  appTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  saveFailedBar: {
    backgroundColor: COLORS.red,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  saveFailedText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 18,
  },
  offlineBar: {
    backgroundColor: COLORS.yellowSoft,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  offlineText: {
    fontSize: 11,
    color: COLORS.text,
    textAlign: 'center',
    lineHeight: 16,
  },
  content: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: COLORS.subtext,
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.card,
    paddingBottom: 4,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  tabIcon: {
    fontSize: 20,
  },
  tabLabel: {
    fontSize: 11,
    color: COLORS.subtext,
    marginTop: 2,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: COLORS.accent,
  },
  tabIndicator: {
    position: 'absolute',
    top: 0,
    height: 3,
    width: 32,
    borderRadius: 2,
    backgroundColor: COLORS.accent,
  },
});
