import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateSelector from '../components/DateSelector';
import { NutrientEvaluation, NutrientStatus, UPPER_LIMIT_KEYS } from '../data/nutrientTargets';
import { averageOverDays, evaluateAll, sumDay, todayKey } from '../logic/nutrition';
import { useRecords } from '../storage/RecordsContext';
import { useSettings } from '../storage/SettingsContext';
import { COLORS } from '../theme';
import { NUTRIENT_LABELS, NUTRIENT_UNITS } from '../types';

type Mode = 'day' | 'week';

const STATUS_STYLE: Record<NutrientStatus, { label: string; color: string; soft: string }> = {
  lack: { label: '不足', color: COLORS.red, soft: COLORS.redSoft },
  'slightly-lack': { label: 'やや不足', color: COLORS.yellow, soft: COLORS.yellowSoft },
  ok: { label: '良好', color: COLORS.green, soft: COLORS.greenSoft },
  excess: { label: '過剰', color: COLORS.red, soft: COLORS.redSoft },
};

function formatAmount(value: number): string {
  return value >= 100 ? String(Math.round(value)) : String(Math.round(value * 10) / 10);
}

function NutrientBar({ evaluation }: { evaluation: NutrientEvaluation }) {
  const { key, total, target, ratio, status } = evaluation;
  const style = STATUS_STYLE[status];
  const widthPct = Math.min(ratio, 1.5) / 1.5;

  return (
    <View style={styles.barRow}>
      <View style={styles.barHeader}>
        <Text style={styles.barLabel}>{NUTRIENT_LABELS[key]}</Text>
        <View style={[styles.statusBadge, { backgroundColor: style.soft }]}>
          <Text style={[styles.statusText, { color: style.color }]}>{style.label}</Text>
        </View>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${widthPct * 100}%`, backgroundColor: style.color }]} />
        {/* 100%の位置マーカー(トラックは150%スケール) */}
        <View style={styles.targetMarker} />
      </View>
      <Text style={styles.barValues}>
        {formatAmount(total)} / {UPPER_LIMIT_KEYS.includes(key) ? '上限 ' : ''}
        {formatAmount(target)} {NUTRIENT_UNITS[key]}({Math.round(ratio * 100)}%)
      </Text>
    </View>
  );
}

export default function NutritionScreen() {
  const { records } = useRecords();
  const { targets } = useSettings();
  const [date, setDate] = useState(todayKey());
  const [mode, setMode] = useState<Mode>('day');

  const { evaluations, recordedDays } = useMemo(() => {
    if (mode === 'day') {
      return { evaluations: evaluateAll(sumDay(records[date]), targets), recordedDays: 1 };
    }
    const { average, recordedDays } = averageOverDays(records, date, 7);
    return { evaluations: evaluateAll(average, targets), recordedDays };
  }, [records, date, mode, targets]);

  const lacking = evaluations.filter((e) => e.status === 'lack' || e.status === 'slightly-lack');
  const excess = evaluations.filter((e) => e.status === 'excess');
  const hasData = evaluations.some((e) => e.total > 0);

  return (
    <View style={styles.container}>
      <DateSelector date={date} onChange={setDate} />
      <View style={styles.modeRow}>
        {(['day', 'week'] as Mode[]).map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.modeButton, mode === m && styles.modeButtonActive]}
            onPress={() => setMode(m)}
          >
            <Text style={[styles.modeText, mode === m && styles.modeTextActive]}>
              {m === 'day' ? 'この日' : '過去7日平均'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        {!hasData ? (
          <Text style={styles.empty}>
            {mode === 'day' ? 'この日の記録がまだありません。' : '過去7日間に記録がありません。'}
            {'\n'}「記録」タブから食事を記録しましょう。
          </Text>
        ) : (
          <>
            <View style={styles.adviceCard}>
              <Text style={styles.adviceTitle}>栄養バランスの指摘</Text>
              {lacking.length === 0 && excess.length === 0 ? (
                <Text style={styles.adviceGood}>すべての栄養素がバランスよく摂れています 👏</Text>
              ) : (
                <>
                  {lacking.length > 0 && (
                    <Text style={styles.adviceText}>
                      ⚠️ 不足気味:{' '}
                      <Text style={styles.adviceStrong}>
                        {lacking.map((e) => NUTRIENT_LABELS[e.key]).join('・')}
                      </Text>
                    </Text>
                  )}
                  {excess.length > 0 && (
                    <Text style={styles.adviceText}>
                      🔺 摂りすぎ:{' '}
                      <Text style={styles.adviceStrong}>
                        {excess.map((e) => NUTRIENT_LABELS[e.key]).join('・')}
                      </Text>
                    </Text>
                  )}
                  <Text style={styles.adviceHint}>
                    「献立」タブで不足分を補う献立を提案できます。
                  </Text>
                </>
              )}
              {mode === 'week' && (
                <Text style={styles.adviceMeta}>記録のある{recordedDays}日分の平均で評価しています</Text>
              )}
            </View>
            {evaluations.map((e) => (
              <NutrientBar key={e.key} evaluation={e} />
            ))}
            <Text style={styles.note}>
              目標値は「設定」タブの性別・年齢・活動量から計算した1日あたりの目安です。縦線は目標100%の位置。
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  modeButtonActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  modeText: {
    fontSize: 13,
    color: COLORS.subtext,
    fontWeight: '600',
  },
  modeTextActive: {
    color: '#fff',
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
  },
  empty: {
    textAlign: 'center',
    color: COLORS.subtext,
    marginTop: 40,
    lineHeight: 22,
  },
  adviceCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 16,
  },
  adviceTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  adviceGood: {
    color: COLORS.green,
    fontWeight: '600',
  },
  adviceText: {
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 4,
    lineHeight: 20,
  },
  adviceStrong: {
    fontWeight: '700',
  },
  adviceHint: {
    fontSize: 12,
    color: COLORS.subtext,
    marginTop: 6,
  },
  adviceMeta: {
    fontSize: 11,
    color: COLORS.subtext,
    marginTop: 8,
  },
  barRow: {
    marginBottom: 14,
  },
  barHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  barLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  statusBadge: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  barTrack: {
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.border,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 6,
  },
  targetMarker: {
    position: 'absolute',
    left: '66.67%',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: 'rgba(61,52,40,0.35)',
  },
  barValues: {
    fontSize: 11,
    color: COLORS.subtext,
    marginTop: 3,
  },
  note: {
    fontSize: 11,
    color: COLORS.subtext,
    marginTop: 8,
    lineHeight: 16,
  },
});
