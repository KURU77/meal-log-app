import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import PantryAddForm from '../components/PantryAddForm';
import PantryHistory from '../components/PantryHistory';
import PantryItemCard from '../components/PantryItemCard';
import {
  GENRE_MAP,
  getExpiryStatus,
  hasExpiry,
  PANTRY_GENRES,
  PantryItem,
  SOON_DAYS,
  sortByExpiry,
  sortUnknownByAge,
} from '../pantry/core';
import { usePantry } from '../storage/PantryContext';
import { COLORS } from '../theme';

type SubTab = 'list' | 'history';

export default function PantryScreen() {
  const {
    items,
    history,
    addItem,
    updateItem,
    removeItem,
    markEaten,
    discardItem,
    deleteHistory,
  } = usePantry();
  const [subTab, setSubTab] = useState<SubTab>('list');
  const [showAddForm, setShowAddForm] = useState(false);
  const [genreFilter, setGenreFilter] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const diffs = items.filter(hasExpiry).map((i) => getExpiryStatus(i.expiryDate).diff);
  const expiredCount = diffs.filter((d) => d < 0).length;
  const soonCount = diffs.filter((d) => d >= 0 && d <= SOON_DAYS).length;
  const unknownCount = items.length - diffs.length;

  const usedGenres = useMemo(
    () => PANTRY_GENRES.filter((g) => items.some((i) => i.genres.includes(g.id))),
    [items]
  );

  const displayItems = useMemo(() => {
    let list = items;
    if (genreFilter) list = list.filter((i) => i.genres.includes(genreFilter));
    const q = query.trim();
    if (q) {
      list = list.filter(
        (i) =>
          i.name.includes(q) ||
          i.memo.includes(q) ||
          i.genres.some((gid) => GENRE_MAP[gid]?.label.includes(q))
      );
    }
    return list;
  }, [items, genreFilter, query]);

  const sections: { title: string; items: PantryItem[] }[] = [
    { title: '賞味期限が近い順', items: sortByExpiry(displayItems) },
    { title: '賞味期限が不明(開封・購入から日が経っている順)', items: sortUnknownByAge(displayItems) },
  ].filter((s) => s.items.length > 0);

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      {/* サマリー */}
      <View style={styles.statsRow}>
        {[
          { label: '期限切れ', count: expiredCount, color: COLORS.red },
          { label: 'まもなく', count: soonCount, color: COLORS.yellow },
          { label: '期限不明', count: unknownCount, color: COLORS.subtext },
          { label: '在庫合計', count: items.length, color: COLORS.green },
        ].map((s) => (
          <View key={s.label} style={styles.statBox}>
            <Text style={[styles.statCount, { color: s.color }]}>{s.count}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* サブタブ */}
      <View style={styles.subTabRow}>
        {(
          [
            { key: 'list', label: `📋 在庫リスト (${items.length})` },
            { key: 'history', label: `🍽️ 食べた・廃棄 (${history.length})` },
          ] as { key: SubTab; label: string }[]
        ).map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.subTabButton, subTab === t.key && styles.subTabActive]}
            onPress={() => setSubTab(t.key)}
          >
            <Text style={[styles.subTabText, subTab === t.key && styles.subTabTextActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {subTab === 'history' ? (
        <PantryHistory history={history} onDelete={deleteHistory} />
      ) : (
        <>
          {/* 追加フォーム(折りたたみ) */}
          <TouchableOpacity style={styles.addToggle} onPress={() => setShowAddForm((s) => !s)}>
            <Text style={styles.addToggleText}>
              {showAddForm ? '− 追加フォームを閉じる' : '＋ 食材を追加'}
            </Text>
          </TouchableOpacity>
          {showAddForm && (
            <PantryAddForm
              onAdd={(input) => {
                addItem(input);
                setShowAddForm(false);
              }}
            />
          )}

          {/* 検索 */}
          <TextInput
            style={styles.search}
            placeholder="🔍 食材名・メモ・ジャンルで検索"
            placeholderTextColor={COLORS.subtext}
            value={query}
            onChangeText={setQuery}
          />

          {/* ジャンルフィルタ */}
          {usedGenres.length > 0 && (
            <View style={styles.genreFilterRow}>
              <TouchableOpacity
                style={[styles.filterChip, !genreFilter && styles.filterChipActive]}
                onPress={() => setGenreFilter(null)}
              >
                <Text style={[styles.filterText, !genreFilter && styles.filterTextActive]}>
                  🗂 すべて ({items.length})
                </Text>
              </TouchableOpacity>
              {usedGenres.map((g) => {
                const count = items.filter((i) => i.genres.includes(g.id)).length;
                const active = genreFilter === g.id;
                return (
                  <TouchableOpacity
                    key={g.id}
                    style={[styles.filterChip, active && { backgroundColor: g.bg, borderColor: g.color }]}
                    onPress={() => setGenreFilter(active ? null : g.id)}
                  >
                    <Text style={[styles.filterText, active && { color: g.color, fontWeight: '700' }]}>
                      {g.emoji} {g.label} ({count})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* リスト(賞味期限順) */}
          {displayItems.length === 0 ? (
            <Text style={styles.empty}>
              {query
                ? `「${query}」に一致する食材はありません 🔍`
                : items.length === 0
                  ? '在庫がまだありません。\n「＋ 食材を追加」から登録しましょう 🌿'
                  : 'このジャンルの食材はありません 🌿'}
            </Text>
          ) : (
            sections.map((section) => (
              <View key={section.title}>
                <Text style={styles.sortNote}>{section.title}</Text>
                {section.items.map((item) => (
                  <PantryItemCard
                    key={item.id}
                    item={item}
                    onUpdate={updateItem}
                    onRemove={removeItem}
                    onEaten={markEaten}
                    onDiscard={discardItem}
                  />
                ))}
              </View>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 32,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    paddingVertical: 10,
  },
  statCount: {
    fontSize: 20,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 10,
    color: COLORS.subtext,
    marginTop: 1,
  },
  subTabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  subTabButton: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  subTabActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  subTabText: {
    fontSize: 12,
    color: COLORS.subtext,
    fontWeight: '600',
  },
  subTabTextActive: {
    color: '#fff',
  },
  addToggle: {
    backgroundColor: COLORS.accentSoft,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginBottom: 12,
  },
  addToggleText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '700',
  },
  search: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 10,
  },
  genreFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  filterText: {
    fontSize: 12,
    color: COLORS.subtext,
    fontWeight: '600',
  },
  filterTextActive: {
    color: '#fff',
  },
  sortNote: {
    fontSize: 11,
    color: COLORS.subtext,
    marginBottom: 8,
  },
  empty: {
    textAlign: 'center',
    color: COLORS.subtext,
    marginTop: 32,
    lineHeight: 22,
    fontSize: 13,
  },
});
