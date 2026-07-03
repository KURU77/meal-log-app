import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { addDaysToKey, formatDateKey, todayKey } from '../logic/nutrition';
import { COLORS } from '../theme';

interface Props {
  date: string;
  onChange: (date: string) => void;
  /** 今日より未来を選べるか(献立提案では未来日を選ぶ) */
  allowFuture?: boolean;
}

export default function DateSelector({ date, onChange, allowFuture = false }: Props) {
  const today = todayKey();
  const isToday = date === today;
  const canGoNext = allowFuture || date < today;

  return (
    <View style={styles.row}>
      <TouchableOpacity style={styles.arrow} onPress={() => onChange(addDaysToKey(date, -1))}>
        <Text style={styles.arrowText}>◀</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.center} onPress={() => onChange(today)}>
        <Text style={styles.dateText}>{formatDateKey(date)}</Text>
        <Text style={styles.todayHint}>{isToday ? '今日' : 'タップで今日へ'}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.arrow, !canGoNext && styles.arrowDisabled]}
        disabled={!canGoNext}
        onPress={() => onChange(addDaysToKey(date, 1))}
      >
        <Text style={[styles.arrowText, !canGoNext && styles.arrowTextDisabled]}>▶</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowDisabled: {
    backgroundColor: COLORS.border,
  },
  arrowText: {
    color: COLORS.accent,
    fontSize: 16,
  },
  arrowTextDisabled: {
    color: COLORS.subtext,
  },
  center: {
    alignItems: 'center',
  },
  dateText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  todayHint: {
    fontSize: 11,
    color: COLORS.subtext,
    marginTop: 2,
  },
});
