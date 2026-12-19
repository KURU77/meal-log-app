import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { todayKey } from '../logic/nutrition';
import {
  ageReference,
  diffLabel,
  elapsedLabel,
  GENRE_MAP,
  getExpiryStatus,
  PANTRY_GENRES,
  PantryItem,
  primaryGenre,
  UNKNOWN_EXPIRY,
} from '../pantry/core';
import { persistImage } from '../storage/store';
import { COLORS } from '../theme';
import { confirmDestructive, notify } from '../utils/confirm';
import DateField from './DateField';
import StoredImage from './StoredImage';

interface Props {
  item: PantryItem;
  onUpdate: (id: string, patch: Partial<PantryItem>) => void;
  onRemove: (id: string) => void;
  onEaten: (id: string, count: number) => void;
  onDiscard: (id: string) => void;
}

export default function PantryItemCard({ item, onUpdate, onRemove, onEaten, onDiscard }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [memoDraft, setMemoDraft] = useState(item.memo);
  const expiry = item.expiryDate ? getExpiryStatus(item.expiryDate) : null;
  const status = expiry ?? UNKNOWN_EXPIRY;
  const age = ageReference(item);
  const today = todayKey();
  const genre = primaryGenre(item);

  const changePhoto = async (source: 'camera' | 'library') => {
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
      try {
        const storedUri = await persistImage(result.assets[0].uri, 'pantry');
        onUpdate(item.id, { photoUri: storedUri });
      } catch (e) {
        console.warn('写真の登録に失敗しました', e);
        notify('写真を保存できませんでした', '別の写真を選ぶか、もう一度お試しください。');
      }
    }
  };

  const toggleGenre = (id: string) => {
    const next = item.genres.includes(id)
      ? item.genres.filter((g) => g !== id)
      : [...item.genres, id];
    if (next.length > 0) onUpdate(item.id, { genres: next });
  };

  return (
    <View style={[styles.card, { borderLeftColor: status.color }]}>
      <TouchableOpacity style={styles.mainRow} onPress={() => setExpanded((e) => !e)}>
        <View style={[styles.icon, { backgroundColor: genre?.bg ?? COLORS.background }]}>
          {item.photoUri ? (
            <StoredImage uri={item.photoUri} style={styles.iconImage} />
          ) : (
            <Text style={{ fontSize: 20 }}>{genre?.emoji ?? '📦'}</Text>
          )}
        </View>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.name} numberOfLines={1}>
            {item.name}
            {item.qty > 1 && <Text style={styles.qtyBadge}> ×{item.qty}</Text>}
          </Text>
          {item.expiryDate && (
            <Text style={styles.date}>期限 {item.expiryDate.replace(/-/g, '/')}</Text>
          )}
          {item.purchasedAt && (
            <Text style={styles.date}>購入 {item.purchasedAt.replace(/-/g, '/')}</Text>
          )}
          {item.openedAt && (
            <Text style={styles.date}>
              開封 {item.openedAt.replace(/-/g, '/')}
              {/* 期限不明の場合は右側に経過日数を出すため、ここでは省く */}
              {expiry ? `(${elapsedLabel('開封', item.openedAt)})` : ''}
            </Text>
          )}
          <View style={styles.genreRow}>
            {item.genres.map((gid) => {
              const g = GENRE_MAP[gid];
              if (!g) return null;
              return (
                <View key={gid} style={[styles.genreBadge, { backgroundColor: g.bg }]}>
                  <Text style={[styles.genreBadgeText, { color: g.color }]}>{g.label}</Text>
                </View>
              );
            })}
          </View>
          {!!item.memo && !expanded && (
            <Text style={styles.memoPreview} numberOfLines={1}>
              📝 {item.memo.split('\n')[0]}
            </Text>
          )}
        </View>

        <View style={styles.rightCol}>
          <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
            <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
          </View>
          <Text style={[styles.diffText, { color: status.color }]}>
            {expiry ? diffLabel(expiry.diff) : elapsedLabel(age.verb, age.date)}
          </Text>
        </View>
      </TouchableOpacity>

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: COLORS.greenSoft }]}
          onPress={() => onEaten(item.id, 1)}
        >
          <Text style={[styles.actionText, { color: COLORS.green }]}>
            ✅ 1個食べた{item.qty > 1 ? `(残り${item.qty - 1})` : ''}
          </Text>
        </TouchableOpacity>
        {expiry?.key === 'expired' && (
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: COLORS.redSoft }]}
            onPress={() =>
              confirmDestructive(
                '廃棄として記録',
                `「${item.name}」${item.qty}個を廃棄したことにして、在庫から外します。`,
                () => onDiscard(item.id)
              )
            }
          >
            <Text style={[styles.actionText, { color: COLORS.red }]}>🗑 廃棄</Text>
          </TouchableOpacity>
        )}
        <View style={styles.qtyControls}>
          <TouchableOpacity
            style={styles.qtyButton}
            onPress={() => onUpdate(item.id, { qty: Math.max(1, item.qty - 1) })}
          >
            <Text style={styles.qtyButtonText}>−</Text>
          </TouchableOpacity>
          <Text style={styles.qtyText}>{item.qty}個</Text>
          <TouchableOpacity
            style={styles.qtyButton}
            onPress={() => onUpdate(item.id, { qty: item.qty + 1 })}
          >
            <Text style={styles.qtyButtonText}>＋</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.expandButton} onPress={() => setExpanded((e) => !e)}>
          <Text style={styles.expandText}>{expanded ? '閉じる' : '編集'}</Text>
        </TouchableOpacity>
      </View>

      {expanded && (
        <View style={styles.detail}>
          <DateField
            label="賞味期限"
            value={item.expiryDate}
            onChange={(expiryDate) => onUpdate(item.id, { expiryDate })}
            hint={expiry ? diffLabel(expiry.diff) : '不明'}
          />
          <DateField
            label="購入日"
            value={item.purchasedAt ?? null}
            onChange={(purchasedAt) => onUpdate(item.id, { purchasedAt })}
            hint={item.purchasedAt ? elapsedLabel('購入', item.purchasedAt) : '未記録'}
            max={today}
            showToday
          />
          <DateField
            label="開封日"
            value={item.openedAt ?? null}
            onChange={(openedAt) => onUpdate(item.id, { openedAt })}
            hint={item.openedAt ? elapsedLabel('開封', item.openedAt) : '未記録'}
            max={today}
            showToday
          />

          <Text style={styles.detailLabel}>📝 メモ・必要な材料</Text>
          <TextInput
            style={styles.memoInput}
            value={memoDraft}
            onChangeText={setMemoDraft}
            placeholder={'例:\n・玉ねぎ\n・にんじん'}
            placeholderTextColor={COLORS.subtext}
            multiline
          />
          <TouchableOpacity
            style={styles.saveMemoButton}
            onPress={() => onUpdate(item.id, { memo: memoDraft.trim() })}
          >
            <Text style={styles.saveMemoText}>メモを保存</Text>
          </TouchableOpacity>

          <Text style={styles.detailLabel}>ジャンル(タップで切替)</Text>
          <View style={styles.genrePicker}>
            {PANTRY_GENRES.map((g) => {
              const active = item.genres.includes(g.id);
              return (
                <TouchableOpacity
                  key={g.id}
                  style={[
                    styles.genreChip,
                    active && { backgroundColor: g.bg, borderColor: g.color },
                  ]}
                  onPress={() => toggleGenre(g.id)}
                >
                  <Text style={[styles.genreChipText, active && { color: g.color, fontWeight: '700' }]}>
                    {g.emoji} {g.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.detailActions}>
            <TouchableOpacity style={styles.detailButton} onPress={() => changePhoto('camera')}>
              <Text style={styles.detailButtonText}>📷 撮影</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.detailButton} onPress={() => changePhoto('library')}>
              <Text style={styles.detailButtonText}>🖼 写真選択</Text>
            </TouchableOpacity>
            {item.photoUri && (
              <TouchableOpacity
                style={[styles.detailButton, { backgroundColor: COLORS.redSoft }]}
                onPress={() =>
                  confirmDestructive('写真を削除', `「${item.name}」の写真だけを削除します。`, () =>
                    onUpdate(item.id, { photoUri: null })
                  )
                }
              >
                <Text style={[styles.detailButtonText, { color: COLORS.red }]}>🗑 写真を削除</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.detailButton, { backgroundColor: COLORS.redSoft }]}
              onPress={() =>
                confirmDestructive('食材を削除', `「${item.name}」を在庫から削除します。`, () =>
                  onRemove(item.id)
                )
              }
            >
              <Text style={[styles.detailButtonText, { color: COLORS.red }]}>食材を削除</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 4,
    padding: 12,
    marginBottom: 10,
  },
  mainRow: {
    flexDirection: 'row',
    gap: 10,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  iconImage: {
    width: '100%',
    height: '100%',
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  qtyBadge: {
    fontSize: 12,
    color: COLORS.subtext,
    fontWeight: '600',
  },
  date: {
    fontSize: 11,
    color: COLORS.subtext,
    marginTop: 1,
  },
  genreRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 3,
  },
  genreBadge: {
    paddingVertical: 1,
    paddingHorizontal: 7,
    borderRadius: 8,
  },
  genreBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  memoPreview: {
    fontSize: 11,
    color: COLORS.subtext,
    marginTop: 2,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 3,
  },
  statusBadge: {
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  diffText: {
    fontSize: 11,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  actionButton: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  qtyButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyButtonText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '700',
  },
  qtyText: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: '600',
    minWidth: 32,
    textAlign: 'center',
  },
  expandButton: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: COLORS.accentSoft,
  },
  expandText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  detail: {
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.subtext,
    marginBottom: 6,
  },
  memoInput: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.text,
    minHeight: 60,
    textAlignVertical: 'top',
    marginBottom: 8,
  },
  saveMemoButton: {
    alignSelf: 'flex-end',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: COLORS.accent,
    marginBottom: 10,
  },
  saveMemoText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  genrePicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  genreChip: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  genreChipText: {
    fontSize: 11,
    color: COLORS.subtext,
  },
  detailActions: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  detailButton: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: COLORS.accentSoft,
  },
  detailButtonText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
  },
});
