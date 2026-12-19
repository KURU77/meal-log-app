import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { createAnalyzer } from '../logic/gemini';
import { sumFoods } from '../logic/nutrition';
import { persistPhoto } from '../storage/store';
import { useRecords } from '../storage/RecordsContext';
import { useSettings } from '../storage/SettingsContext';
import { COLORS } from '../theme';
import { FoodItem, MEAL_LABELS, MealRecord, MealType, RecordedFood } from '../types';
import { confirmDestructive, notify } from '../utils/confirm';
import FoodPickerModal from './FoodPickerModal';
import StoredImage from './StoredImage';

interface Props {
  date: string;
  mealType: MealType;
  record: MealRecord | undefined;
}

const MEAL_ICONS: Record<MealType, string> = {
  breakfast: '🌅',
  lunch: '☀️',
  dinner: '🌙',
  snack: '🍩',
};

export default function MealCard({ date, mealType, record }: Props) {
  const { upsertMeal, removeMeal } = useRecords();
  const { geminiApiKey } = useSettings();
  const [analyzing, setAnalyzing] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);

  const foods = record?.foods ?? [];
  const totals = sumFoods(foods);

  const handlePhoto = async (source: 'camera' | 'library') => {
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: 'images',
      quality: 0.6,
      allowsEditing: false,
    };
    let result: ImagePicker.ImagePickerResult;
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        notify('カメラを使用できません', '設定からカメラへのアクセスを許可してください。');
        return;
      }
      result = await ImagePicker.launchCameraAsync(options);
    } else {
      result = await ImagePicker.launchImageLibraryAsync(options);
    }
    if (result.canceled || !result.assets?.length) return;

    setAnalyzing(true);
    try {
      const storedUri = await persistPhoto(result.assets[0].uri, date, mealType);
      const analyzer = createAnalyzer(geminiApiKey || null);
      const detected = await analyzer.analyze(storedUri, mealType);
      upsertMeal({
        date,
        mealType,
        photoUri: storedUri,
        foods: detected,
        analyzedByAI: true,
        updatedAt: Date.now(),
      });
    } catch (e) {
      console.warn('写真の登録に失敗しました', e);
      notify('写真を保存できませんでした', '別の写真を選ぶか、もう一度お試しください。');
    } finally {
      setAnalyzing(false);
    }
  };

  const updateFoods = (newFoods: RecordedFood[]) => {
    upsertMeal({
      date,
      mealType,
      photoUri: record?.photoUri ?? null,
      foods: newFoods,
      analyzedByAI: record?.analyzedByAI ?? false,
      updatedAt: Date.now(),
    });
  };

  const deletePhotoOnly = () => {
    const message =
      foods.length > 0
        ? '写真だけを削除します。食品とカロリー・栄養素の記録は残ります。'
        : '写真を削除します。';
    confirmDestructive('写真を削除', message, () => {
      // 食品がなければ空の記録になるので、記録ごと消す
      if (!record || foods.length === 0) removeMeal(date, mealType);
      else upsertMeal({ ...record, photoUri: null, updatedAt: Date.now() });
    });
  };

  const changeServings = (index: number, delta: number) => {
    const next = foods.map((f, i) =>
      i === index ? { ...f, servings: Math.max(0.5, Math.round((f.servings + delta) * 2) / 2) } : f
    );
    updateFoods(next);
  };

  const removeFood = (index: number) => {
    updateFoods(foods.filter((_, i) => i !== index));
  };

  const addFood = (item: FoodItem) => {
    updateFoods([
      ...foods,
      { foodId: item.id, name: item.name, servings: 1, nutrients: item.nutrients },
    ]);
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.mealTitle}>
          {MEAL_ICONS[mealType]} {MEAL_LABELS[mealType]}
        </Text>
        {foods.length > 0 && (
          <Text style={styles.kcal}>{Math.round(totals.energy)} kcal</Text>
        )}
      </View>

      {record?.photoUri ? (
        <View style={styles.photoWrap}>
          <StoredImage uri={record.photoUri} style={styles.photo} />
          {!analyzing && (
            <TouchableOpacity style={styles.photoDelete} onPress={deletePhotoOnly}>
              <Text style={styles.photoDeleteText}>🗑 写真を削除</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}

      {analyzing ? (
        <View style={styles.analyzing}>
          <ActivityIndicator color={COLORS.accent} />
          <Text style={styles.analyzingText}>写真から具材・栄養素を判定中…</Text>
        </View>
      ) : (
        <>
          {foods.length > 0 && (
            <View style={styles.foodList}>
              {record?.analyzedByAI && (
                <Text style={styles.aiNote}>AI判定結果(タップで訂正できます)</Text>
              )}
              {foods.map((food, index) => (
                <View key={`${food.foodId}-${index}`} style={styles.foodRow}>
                  <Text style={styles.foodName} numberOfLines={1}>
                    {food.name}
                  </Text>
                  <View style={styles.servingControls}>
                    <TouchableOpacity style={styles.stepButton} onPress={() => changeServings(index, -0.5)}>
                      <Text style={styles.stepText}>−</Text>
                    </TouchableOpacity>
                    <Text style={styles.servings}>{food.servings}人前</Text>
                    <TouchableOpacity style={styles.stepButton} onPress={() => changeServings(index, 0.5)}>
                      <Text style={styles.stepText}>＋</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.removeButton} onPress={() => removeFood(index)}>
                      <Text style={styles.removeText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}

          <View style={styles.actions}>
            <TouchableOpacity style={styles.actionButton} onPress={() => handlePhoto('camera')}>
              <Text style={styles.actionText}>📷 {record?.photoUri ? '撮り直す' : '写真を撮る'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} onPress={() => handlePhoto('library')}>
              <Text style={styles.actionText}>🖼 選択</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} onPress={() => setPickerVisible(true)}>
              <Text style={styles.actionText}>＋ 食品追加</Text>
            </TouchableOpacity>
            {record && (
              <TouchableOpacity
                style={[styles.actionButton, styles.deleteButton]}
                onPress={() =>
                  confirmDestructive('記録を削除', `${MEAL_LABELS[mealType]}の記録と写真を削除します。`, () =>
                    removeMeal(date, mealType)
                  )
                }
              >
                <Text style={[styles.actionText, styles.deleteText]}>記録を削除</Text>
              </TouchableOpacity>
            )}
          </View>
        </>
      )}

      <FoodPickerModal
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        onSelect={addFood}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  mealTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  kcal: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.accent,
  },
  photo: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    backgroundColor: COLORS.border,
  },
  photoWrap: {
    marginBottom: 10,
  },
  photoDelete: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  photoDeleteText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  analyzing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 16,
    justifyContent: 'center',
  },
  analyzingText: {
    color: COLORS.subtext,
    fontSize: 14,
  },
  foodList: {
    marginBottom: 10,
  },
  aiNote: {
    fontSize: 11,
    color: COLORS.blue,
    marginBottom: 6,
  },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  foodName: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
    marginRight: 8,
  },
  servingControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    color: COLORS.accent,
    fontSize: 16,
    fontWeight: '700',
  },
  servings: {
    fontSize: 13,
    color: COLORS.text,
    minWidth: 48,
    textAlign: 'center',
  },
  removeButton: {
    marginLeft: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: {
    color: COLORS.red,
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: COLORS.accentSoft,
  },
  actionText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '600',
  },
  deleteButton: {
    backgroundColor: COLORS.redSoft,
  },
  deleteText: {
    color: COLORS.red,
  },
});
