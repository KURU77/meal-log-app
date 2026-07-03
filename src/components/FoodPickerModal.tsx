import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { FOOD_DATABASE } from '../data/foodDatabase';
import { useFoods } from '../storage/FoodsContext';
import { COLORS } from '../theme';
import {
  FoodItem,
  NUTRIENT_KEYS,
  NUTRIENT_LABELS,
  NUTRIENT_UNITS,
  NutrientKey,
  ZERO_NUTRIENTS,
} from '../types';
import { confirmDestructive } from '../utils/confirm';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSelect: (food: FoodItem) => void;
}

const CUSTOM_CATEGORY = 'オリジナル';

/** オリジナル食品の登録フォーム */
function CustomFoodForm({ onDone }: { onDone: () => void }) {
  const { addFood } = useFoods();
  const [name, setName] = useState('');
  const [values, setValues] = useState<Record<NutrientKey, string>>(
    () => Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, ''])) as Record<NutrientKey, string>
  );

  const setValue = (key: NutrientKey, text: string) => {
    setValues((prev) => ({ ...prev, [key]: text }));
  };

  const submit = () => {
    if (!name.trim()) return;
    const nutrients = { ...ZERO_NUTRIENTS };
    for (const key of NUTRIENT_KEYS) {
      const n = Number(values[key].replace(',', '.'));
      nutrients[key] = Number.isFinite(n) && n >= 0 ? n : 0;
    }
    addFood({ name: name.trim(), category: CUSTOM_CATEGORY, nutrients });
    onDone();
  };

  return (
    <ScrollView contentContainerStyle={styles.formScroll}>
      <Text style={styles.formNote}>
        1人前あたりの栄養素を入力してください(わかる項目だけでOK、空欄は0になります)。
        パッケージの栄養成分表示を参考にすると正確です。
      </Text>
      <TextInput
        style={styles.formInput}
        placeholder="食品名(例:母の肉じゃが、プロテインバー)"
        placeholderTextColor={COLORS.subtext}
        value={name}
        onChangeText={setName}
      />
      <View style={styles.nutrientGrid}>
        {NUTRIENT_KEYS.map((key) => (
          <View key={key} style={styles.nutrientCell}>
            <Text style={styles.nutrientLabel}>
              {NUTRIENT_LABELS[key]}({NUTRIENT_UNITS[key]})
            </Text>
            <TextInput
              style={styles.nutrientInput}
              placeholder="0"
              placeholderTextColor={COLORS.subtext}
              value={values[key]}
              onChangeText={(t) => setValue(key, t)}
              keyboardType={Platform.OS === 'web' ? undefined : 'decimal-pad'}
            />
          </View>
        ))}
      </View>
      <TouchableOpacity
        style={[styles.formSubmit, !name.trim() && styles.formSubmitDisabled]}
        disabled={!name.trim()}
        onPress={submit}
      >
        <Text style={styles.formSubmitText}>オリジナル食品を登録</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

export default function FoodPickerModal({ visible, onClose, onSelect }: Props) {
  const { customFoods, removeFood } = useFoods();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const allFoods = useMemo(() => [...customFoods, ...FOOD_DATABASE], [customFoods]);
  const categories = useMemo(
    () => Array.from(new Set(allFoods.map((f) => f.category))),
    [allFoods]
  );

  const filtered = useMemo(
    () =>
      allFoods.filter(
        (f) => (!category || f.category === category) && (!query || f.name.includes(query))
      ),
    [allFoods, query, category]
  );

  return (
    // Webではreact-native-webが終了アニメーション完了を待ち続けて閉じられないことがあるためnone
    <Modal
      visible={visible}
      animationType={Platform.OS === 'web' ? 'none' : 'slide'}
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{showForm ? 'オリジナル食品を登録' : '食品を追加'}</Text>
            <View style={styles.headerButtons}>
              <TouchableOpacity onPress={() => setShowForm((s) => !s)} style={styles.customButton}>
                <Text style={styles.customButtonText}>
                  {showForm ? '← 一覧に戻る' : '＋ オリジナル食品'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Text style={styles.closeText}>閉じる</Text>
              </TouchableOpacity>
            </View>
          </View>

          {showForm ? (
            <CustomFoodForm onDone={() => setShowForm(false)} />
          ) : (
            <>
              <TextInput
                style={styles.search}
                placeholder="食品名で検索"
                placeholderTextColor={COLORS.subtext}
                value={query}
                onChangeText={setQuery}
              />
              <View style={styles.categories}>
                <TouchableOpacity
                  style={[styles.categoryChip, !category && styles.categoryChipActive]}
                  onPress={() => setCategory(null)}
                >
                  <Text style={[styles.categoryText, !category && styles.categoryTextActive]}>
                    すべて
                  </Text>
                </TouchableOpacity>
                {categories.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.categoryChip, category === c && styles.categoryChipActive]}
                    onPress={() => setCategory(category === c ? null : c)}
                  >
                    <Text style={[styles.categoryText, category === c && styles.categoryTextActive]}>
                      {c}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <FlatList
                data={filtered}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => {
                  const isCustom = item.category === CUSTOM_CATEGORY;
                  return (
                    <View style={styles.foodRow}>
                      <TouchableOpacity
                        style={styles.foodMain}
                        onPress={() => {
                          onSelect(item);
                          onClose();
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.foodName}>
                            {isCustom ? '⭐ ' : ''}
                            {item.name}
                          </Text>
                          <Text style={styles.foodMeta}>
                            {item.category} ・ {Math.round(item.nutrients.energy)}kcal /
                            たんぱく質{item.nutrients.protein}g
                          </Text>
                        </View>
                        <Text style={styles.addMark}>＋</Text>
                      </TouchableOpacity>
                      {isCustom && (
                        <TouchableOpacity
                          style={styles.deleteButton}
                          onPress={() =>
                            confirmDestructive(
                              'オリジナル食品を削除',
                              `「${item.name}」を削除します(過去の記録には影響しません)。`,
                              () => removeFood(item.id)
                            )
                          }
                        >
                          <Text style={styles.deleteText}>✕</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                }}
                ListEmptyComponent={<Text style={styles.empty}>該当する食品がありません</Text>}
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    height: '80%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    flexShrink: 1,
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  customButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: COLORS.accentSoft,
  },
  customButtonText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  closeButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  closeText: {
    color: COLORS.accent,
    fontWeight: '600',
  },
  search: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.text,
    marginBottom: 10,
  },
  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  categoryChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  categoryChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  categoryText: {
    fontSize: 13,
    color: COLORS.subtext,
  },
  categoryTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  foodMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  foodName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  foodMeta: {
    fontSize: 12,
    color: COLORS.subtext,
    marginTop: 2,
  },
  addMark: {
    fontSize: 20,
    color: COLORS.accent,
    fontWeight: '700',
    paddingHorizontal: 6,
  },
  deleteButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  deleteText: {
    color: COLORS.red,
    fontSize: 12,
  },
  empty: {
    textAlign: 'center',
    color: COLORS.subtext,
    marginTop: 24,
  },
  formScroll: {
    paddingBottom: 24,
  },
  formNote: {
    fontSize: 12,
    color: COLORS.subtext,
    lineHeight: 18,
    marginBottom: 10,
  },
  formInput: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.text,
    marginBottom: 12,
  },
  nutrientGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  nutrientCell: {
    width: '48%',
    flexGrow: 1,
  },
  nutrientLabel: {
    fontSize: 11,
    color: COLORS.subtext,
    fontWeight: '600',
    marginBottom: 3,
  },
  nutrientInput: {
    backgroundColor: COLORS.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 14,
    color: COLORS.text,
  },
  formSubmit: {
    backgroundColor: COLORS.accent,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  formSubmitDisabled: {
    opacity: 0.4,
  },
  formSubmitText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
});
