import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { addDaysToKey, todayKey } from '../logic/nutrition';
import {
  diffLabel,
  elapsedLabel,
  getExpiryStatus,
  PANTRY_GENRES,
  PantryItem,
} from '../pantry/core';
import { persistImage } from '../storage/store';
import { COLORS } from '../theme';
import { notify } from '../utils/confirm';
import DateField from './DateField';

interface Props {
  onAdd: (input: Omit<PantryItem, 'id' | 'createdAt'>) => void;
}

const QUICK_OFFSETS = [
  { label: '3日', days: 3 },
  { label: '1週間', days: 7 },
  { label: '2週間', days: 14 },
  { label: '1ヶ月', days: 30 },
  { label: '3ヶ月', days: 90 },
  { label: '半年', days: 180 },
  { label: '1年', days: 365 },
];

export default function PantryAddForm({ onAdd }: Props) {
  const [name, setName] = useState('');
  const [expiryDate, setExpiryDate] = useState<string | null>(() => addDaysToKey(todayKey(), 7));
  const [purchasedAt, setPurchasedAt] = useState<string | null>(null);
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [genres, setGenres] = useState<string[]>(['ingredient']);
  const [memo, setMemo] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const today = todayKey();

  const toggleGenre = (id: string) => {
    setGenres((prev) => (prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]));
  };

  const pickPhoto = async (source: 'camera' | 'library') => {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: 'images', quality: 0.5 };
    let result: ImagePicker.ImagePickerResult;
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
      result = await ImagePicker.launchCameraAsync(options);
    } else {
      result = await ImagePicker.launchImageLibraryAsync(options);
    }
    if (!result.canceled && result.assets?.length) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const submit = async () => {
    if (!name.trim()) return;
    let storedUri: string | null = null;
    try {
      if (photoUri) storedUri = await persistImage(photoUri, 'pantry');
    } catch (e) {
      console.warn('写真の登録に失敗しました', e);
      notify('写真を保存できませんでした', '別の写真を選ぶか、もう一度お試しください。');
      return;
    }
    onAdd({
      name: name.trim(),
      expiryDate,
      purchasedAt,
      openedAt,
      genres: genres.length > 0 ? genres : ['ingredient'],
      memo: memo.trim(),
      qty,
      photoUri: storedUri,
    });
    setName('');
    setExpiryDate(addDaysToKey(todayKey(), 7));
    setPurchasedAt(null);
    setOpenedAt(null);
    setQty(1);
    setGenres(['ingredient']);
    setMemo('');
    setPhotoUri(null);
  };

  return (
    <View style={styles.card}>
      <TextInput
        style={styles.input}
        placeholder="食品名(例:うどん)"
        placeholderTextColor={COLORS.subtext}
        value={name}
        onChangeText={setName}
      />

      <DateField
        label="賞味期限"
        value={expiryDate}
        onChange={setExpiryDate}
        hint={expiryDate ? diffLabel(getExpiryStatus(expiryDate).diff) : '不明'}
      />
      <View style={styles.chipRow}>
        <TouchableOpacity
          style={[styles.chip, !expiryDate && styles.chipActive]}
          onPress={() => setExpiryDate(null)}
        >
          <Text style={[styles.chipText, !expiryDate && styles.chipTextActive]}>不明</Text>
        </TouchableOpacity>
        {QUICK_OFFSETS.map((o) => {
          const date = addDaysToKey(today, o.days);
          const active = expiryDate === date;
          return (
            <TouchableOpacity
              key={o.days}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setExpiryDate(date)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <DateField
        label="購入日(任意)"
        value={purchasedAt}
        onChange={setPurchasedAt}
        hint={purchasedAt ? elapsedLabel('購入', purchasedAt) : '未記録'}
        max={today}
        showToday
      />
      <DateField
        label="開封日(任意)"
        value={openedAt}
        onChange={setOpenedAt}
        hint={openedAt ? elapsedLabel('開封', openedAt) : '未記録'}
        max={today}
        showToday
      />

      <View style={styles.qtyRow}>
        <Text style={styles.fieldLabel}>個数</Text>
        <TouchableOpacity style={styles.qtyButton} onPress={() => setQty((q) => Math.max(1, q - 1))}>
          <Text style={styles.qtyButtonText}>−</Text>
        </TouchableOpacity>
        <Text style={styles.qtyValue}>{qty}</Text>
        <TouchableOpacity style={styles.qtyButton} onPress={() => setQty((q) => q + 1)}>
          <Text style={styles.qtyButtonText}>＋</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.fieldLabel}>ジャンル(複数選択可)</Text>
      <View style={styles.chipRow}>
        {PANTRY_GENRES.map((g) => {
          const active = genres.includes(g.id);
          return (
            <TouchableOpacity
              key={g.id}
              style={[styles.genreChip, active && { backgroundColor: g.bg, borderColor: g.color }]}
              onPress={() => toggleGenre(g.id)}
            >
              <Text style={[styles.genreText, active && { color: g.color, fontWeight: '700' }]}>
                {g.emoji} {g.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TextInput
        style={[styles.input, styles.memoInput]}
        placeholder="メモ・必要な材料(任意)"
        placeholderTextColor={COLORS.subtext}
        value={memo}
        onChangeText={setMemo}
        multiline
      />

      <View style={styles.photoRow}>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.photoPreview} />
        ) : (
          <View style={styles.photoPlaceholder}>
            <Text style={{ fontSize: 20 }}>📷</Text>
          </View>
        )}
        <TouchableOpacity style={styles.photoButton} onPress={() => pickPhoto('camera')}>
          <Text style={styles.photoButtonText}>撮影</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.photoButton} onPress={() => pickPhoto('library')}>
          <Text style={styles.photoButtonText}>選択</Text>
        </TouchableOpacity>
        {photoUri && (
          <TouchableOpacity style={styles.photoButton} onPress={() => setPhotoUri(null)}>
            <Text style={[styles.photoButtonText, { color: COLORS.red }]}>削除</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.photoHint}>写真は任意</Text>
      </View>

      <TouchableOpacity
        style={[styles.submitButton, !name.trim() && styles.submitDisabled]}
        disabled={!name.trim()}
        onPress={submit}
      >
        <Text style={styles.submitText}>追加する</Text>
      </TouchableOpacity>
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
    marginBottom: 12,
  },
  input: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.text,
    marginBottom: 12,
  },
  memoInput: {
    minHeight: 56,
    textAlignVertical: 'top',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.subtext,
    marginBottom: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 14,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  chipText: {
    fontSize: 12,
    color: COLORS.subtext,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#fff',
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  qtyButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyButtonText: {
    color: COLORS.accent,
    fontSize: 16,
    fontWeight: '700',
  },
  qtyValue: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    minWidth: 24,
    textAlign: 'center',
  },
  genreChip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  genreText: {
    fontSize: 12,
    color: COLORS.subtext,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  photoPreview: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.border,
  },
  photoPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoButton: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: COLORS.accentSoft,
  },
  photoButtonText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  photoHint: {
    fontSize: 11,
    color: COLORS.subtext,
  },
  submitButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitDisabled: {
    opacity: 0.4,
  },
  submitText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
});
