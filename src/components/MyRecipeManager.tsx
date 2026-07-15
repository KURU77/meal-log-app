import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { CustomRecipe } from '../logic/mealPlan';
import { COLORS } from '../theme';
import { MEAL_LABELS, NUTRIENT_KEYS, NUTRIENT_LABELS, NutrientKey, PLAN_MEAL_TYPES, PlanMealType } from '../types';
import { confirmDestructive } from '../utils/confirm';

interface Props {
  recipes: CustomRecipe[];
  onAdd: (recipe: Omit<CustomRecipe, 'id'>) => void;
  onRemove: (id: string) => void;
}

/** 献立提案で使う「マイ献立」の登録・削除UI */
export default function MyRecipeManager({ recipes, onAdd, onRemove }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [mealType, setMealType] = useState<PlanMealType>('dinner');
  const [title, setTitle] = useState('');
  const [itemsText, setItemsText] = useState('');
  const [point, setPoint] = useState('');
  const [richIn, setRichIn] = useState<NutrientKey[]>([]);

  const toggleNutrient = (key: NutrientKey) => {
    setRichIn((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const submit = () => {
    if (!title.trim()) return;
    const items = itemsText
      .split(/[、,/・\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    onAdd({
      mealType,
      title: title.trim(),
      items: items.length > 0 ? items : [title.trim()],
      point: point.trim(),
      richIn,
    });
    setTitle('');
    setItemsText('');
    setPoint('');
    setRichIn([]);
    setShowForm(false);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>📖 マイ献立({recipes.length}件)</Text>
        <TouchableOpacity style={styles.toggleButton} onPress={() => setShowForm((s) => !s)}>
          <Text style={styles.toggleText}>{showForm ? '− 閉じる' : '＋ 追加'}</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.note}>
        登録したオリジナル献立は、条件に合うとき提案で優先的に採用されます。
      </Text>

      {showForm && (
        <View style={styles.form}>
          <View style={styles.mealTypeRow}>
            {PLAN_MEAL_TYPES.map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.mealTypeChip, mealType === m && styles.mealTypeChipActive]}
                onPress={() => setMealType(m)}
              >
                <Text style={[styles.mealTypeText, mealType === m && styles.mealTypeTextActive]}>
                  {MEAL_LABELS[m]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={styles.input}
            placeholder="献立名(例:我が家の豚汁定食)"
            placeholderTextColor={COLORS.subtext}
            value={title}
            onChangeText={setTitle}
          />
          <TextInput
            style={styles.input}
            placeholder="料理(「、」区切り 例:ごはん、豚汁、卵焼き)"
            placeholderTextColor={COLORS.subtext}
            value={itemsText}
            onChangeText={setItemsText}
          />
          <TextInput
            style={styles.input}
            placeholder="ポイント・メモ(任意)"
            placeholderTextColor={COLORS.subtext}
            value={point}
            onChangeText={setPoint}
          />
          <Text style={styles.fieldLabel}>この献立で補える栄養素(任意・複数可)</Text>
          <View style={styles.nutrientRow}>
            {NUTRIENT_KEYS.filter((k) => k !== 'salt').map((key) => {
              const active = richIn.includes(key);
              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.nutrientChip, active && styles.nutrientChipActive]}
                  onPress={() => toggleNutrient(key)}
                >
                  <Text style={[styles.nutrientText, active && styles.nutrientTextActive]}>
                    {NUTRIENT_LABELS[key]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity
            style={[styles.submitButton, !title.trim() && styles.submitDisabled]}
            disabled={!title.trim()}
            onPress={submit}
          >
            <Text style={styles.submitText}>マイ献立に登録</Text>
          </TouchableOpacity>
        </View>
      )}

      {recipes.map((recipe) => (
        <View key={recipe.id} style={styles.recipeRow}>
          <View style={styles.mealTypeBadge}>
            <Text style={styles.mealTypeBadgeText}>{MEAL_LABELS[recipe.mealType]}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.recipeTitle}>{recipe.title}</Text>
            <Text style={styles.recipeItems} numberOfLines={1}>
              {recipe.items.join(' / ')}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() =>
              confirmDestructive('マイ献立を削除', `「${recipe.title}」を削除します。`, () =>
                onRemove(recipe.id)
              )
            }
          >
            <Text style={styles.deleteText}>✕</Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  toggleButton: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: COLORS.accentSoft,
  },
  toggleText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  note: {
    fontSize: 11,
    color: COLORS.subtext,
    marginTop: 4,
    marginBottom: 8,
  },
  form: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    marginBottom: 8,
  },
  mealTypeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  mealTypeChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  mealTypeChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  mealTypeText: {
    fontSize: 12,
    color: COLORS.subtext,
    fontWeight: '600',
  },
  mealTypeTextActive: {
    color: '#fff',
  },
  input: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.subtext,
    marginBottom: 6,
  },
  nutrientRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  nutrientChip: {
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  nutrientChipActive: {
    backgroundColor: COLORS.greenSoft,
    borderColor: COLORS.green,
  },
  nutrientText: {
    fontSize: 11,
    color: COLORS.subtext,
  },
  nutrientTextActive: {
    color: COLORS.green,
    fontWeight: '700',
  },
  submitButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  submitDisabled: {
    opacity: 0.4,
  },
  submitText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  recipeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  mealTypeBadge: {
    backgroundColor: COLORS.accentSoft,
    borderRadius: 8,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  mealTypeBadgeText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  recipeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  recipeItems: {
    fontSize: 11,
    color: COLORS.subtext,
    marginTop: 1,
  },
  deleteButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: COLORS.red,
    fontSize: 12,
  },
});
