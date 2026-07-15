import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MyRecipeManager from '../components/MyRecipeManager';
import { createMealPlanner } from '../logic/gemini';
import { MealPlan } from '../logic/mealPlan';
import { addDaysToKey, averageOverDays, evaluateAll, formatDateKey, todayKey } from '../logic/nutrition';
import { diffLabel, getExpiryStatus, sortByExpiry } from '../pantry/core';
import { usePantry } from '../storage/PantryContext';
import { useRecipes } from '../storage/RecipesContext';
import { useRecords } from '../storage/RecordsContext';
import { useSettings } from '../storage/SettingsContext';
import { COLORS } from '../theme';
import { MEAL_LABELS, PLAN_MEAL_TYPES } from '../types';

export default function PlanScreen() {
  const { records } = useRecords();
  const { targets, geminiApiKey } = useSettings();
  const { items: pantryItems } = usePantry();
  const { recipes, addRecipe, removeRecipe } = useRecipes();
  const today = todayKey();

  // 賞味期限が21日以内(期限切れ除く)の在庫を期限順に
  const expiringItems = sortByExpiry(pantryItems).filter((item) => {
    const d = getExpiryStatus(item.expiryDate).diff;
    return d >= 0 && d <= 21;
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [plan, setPlan] = useState<MealPlan | null>(null);
  const [loading, setLoading] = useState(false);

  // 今日を含む7日先まで選択できる
  const dateChoices = Array.from({ length: 7 }, (_, i) => addDaysToKey(today, i));

  const generate = async () => {
    setLoading(true);
    setPlan(null);
    try {
      // 昨日までの7日間の平均から不足栄養素を割り出して提案に使う
      const { average } = averageOverDays(records, addDaysToKey(today, -1), 7);
      const evaluations = evaluateAll(average, targets);
      const planner = createMealPlanner(geminiApiKey || null, recipes);
      const result = await planner.suggest(
        selectedDate,
        evaluations,
        expiringItems.map((i) => i.name)
      );
      setPlan(result);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.heading}>献立を提案してほしい日を選択</Text>
      <View style={styles.dateChips}>
        {dateChoices.map((d) => (
          <TouchableOpacity
            key={d}
            style={[styles.chip, selectedDate === d && styles.chipActive]}
            onPress={() => {
              setSelectedDate(d);
              setPlan(null);
            }}
          >
            <Text style={[styles.chipText, selectedDate === d && styles.chipTextActive]}>
              {d === today ? '今日' : formatDateKey(d)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {expiringItems.length > 0 && (
        <View style={styles.expiringCard}>
          <Text style={styles.expiringTitle}>⏰ 賞味期限が近い在庫(提案で優先します)</Text>
          <View style={styles.expiringChips}>
            {expiringItems.slice(0, 8).map((item) => (
              <View key={item.id} style={styles.expiringChip}>
                <Text style={styles.expiringChipText}>
                  {item.name}({diffLabel(getExpiryStatus(item.expiryDate).diff)})
                </Text>
              </View>
            ))}
            {expiringItems.length > 8 && (
              <Text style={styles.expiringMore}>ほか{expiringItems.length - 8}件</Text>
            )}
          </View>
        </View>
      )}

      <TouchableOpacity style={styles.generateButton} onPress={generate} disabled={loading}>
        <Text style={styles.generateText}>
          {loading ? '献立を考え中…' : `✨ ${formatDateKey(selectedDate)}の献立を提案`}
        </Text>
      </TouchableOpacity>

      {loading && (
        <View style={styles.loading}>
          <ActivityIndicator color={COLORS.accent} size="large" />
          <Text style={styles.loadingText}>直近の栄養バランスを分析しています…</Text>
        </View>
      )}

      {plan && (
        <View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryText}>{plan.summary}</Text>
            <Text style={styles.generatedBy}>
              {plan.generatedBy === 'gemini' ? 'AI提案(Gemini)' : 'デモ提案(ルールベース)'}
            </Text>
          </View>
          {PLAN_MEAL_TYPES.map((mealType) => {
            const meal = plan.meals[mealType];
            return (
              <View key={mealType} style={styles.mealCard}>
                <Text style={styles.mealType}>{MEAL_LABELS[mealType]}</Text>
                <Text style={styles.mealTitle}>{meal.title}</Text>
                <Text style={styles.mealItems}>{meal.items.join(' / ')}</Text>
                <Text style={styles.mealPoint}>💡 {meal.point}</Text>
              </View>
            );
          })}
        </View>
      )}

      {!plan && !loading && (
        <Text style={styles.hint}>
          直近7日間の記録から不足している栄養素を分析し、それを補う1日分の献立(朝・昼・夕)を提案します。
          {geminiApiKey
            ? ' Gemini AIによる提案が有効です。'
            : ' 「設定」タブでGemini APIキー(無料)を設定するとAI提案になります。'}
        </Text>
      )}

      <MyRecipeManager recipes={recipes} onAdd={addRecipe} onRemove={removeRecipe} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 32,
  },
  heading: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 10,
  },
  dateChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  chipText: {
    fontSize: 13,
    color: COLORS.subtext,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#fff',
  },
  generateButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 16,
  },
  generateText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  loading: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 12,
  },
  loadingText: {
    color: COLORS.subtext,
    fontSize: 13,
  },
  expiringCard: {
    backgroundColor: COLORS.yellowSoft,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  expiringTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  expiringChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  expiringChip: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  expiringChipText: {
    fontSize: 11,
    color: COLORS.text,
    fontWeight: '600',
  },
  expiringMore: {
    fontSize: 11,
    color: COLORS.subtext,
  },
  summaryCard: {
    backgroundColor: COLORS.accentSoft,
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  summaryText: {
    fontSize: 14,
    color: COLORS.text,
    lineHeight: 21,
  },
  generatedBy: {
    fontSize: 11,
    color: COLORS.subtext,
    marginTop: 8,
  },
  mealCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 12,
  },
  mealType: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.accent,
    marginBottom: 4,
  },
  mealTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  mealItems: {
    fontSize: 13,
    color: COLORS.text,
    lineHeight: 19,
    marginBottom: 6,
  },
  mealPoint: {
    fontSize: 12,
    color: COLORS.subtext,
    lineHeight: 18,
  },
  hint: {
    fontSize: 12,
    color: COLORS.subtext,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 12,
  },
});
