import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import DateSelector from '../components/DateSelector';
import MealCard from '../components/MealCard';
import { sumDay } from '../logic/nutrition';
import { useRecords } from '../storage/RecordsContext';
import { COLORS } from '../theme';
import { MEAL_TYPES } from '../types';

interface Props {
  date: string;
  onChangeDate: (date: string) => void;
}

export default function RecordScreen({ date, onChangeDate }: Props) {
  const { records } = useRecords();

  const day = records[date];
  const totals = sumDay(day);

  return (
    <View style={styles.container}>
      <DateSelector date={date} onChange={onChangeDate} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.summaryBar}>
          <Text style={styles.summaryLabel}>この日の合計</Text>
          <Text style={styles.summaryValue}>{Math.round(totals.energy)} kcal</Text>
        </View>
        {MEAL_TYPES.map((mealType) => (
          <MealCard key={mealType} date={date} mealType={mealType} record={day?.[mealType]} />
        ))}
        <Text style={styles.hint}>
          写真を撮ると具材と栄養素を自動判定します(「設定」タブでGemini APIキーを設定すると本物のAI判定、未設定ならデモ判定)。判定結果は人前の増減・食品の追加/削除で訂正できます。
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
  },
  summaryBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.accentSoft,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  summaryLabel: {
    fontSize: 13,
    color: COLORS.subtext,
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.accent,
  },
  hint: {
    fontSize: 12,
    color: COLORS.subtext,
    lineHeight: 18,
    marginTop: 4,
  },
});
