import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { EatenRecord, GENRE_MAP, primaryGenre } from '../pantry/core';
import { COLORS } from '../theme';
import { confirmDestructive } from '../utils/confirm';

interface Props {
  history: EatenRecord[];
  onDelete: (historyId: string) => void;
}

export default function PantryHistory({ history, onDelete }: Props) {
  const grouped = useMemo(() => {
    const sorted = [...history].sort((a, b) => b.eatenAt.localeCompare(a.eatenAt));
    const map: Record<string, EatenRecord[]> = {};
    for (const record of sorted) {
      const monthKey = record.eatenAt.slice(0, 7);
      (map[monthKey] ??= []).push(record);
    }
    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  }, [history]);

  if (history.length === 0) {
    return (
      <Text style={styles.empty}>
        食べた・廃棄の記録がありません 🍽️{'\n'}在庫の「✅ 1個食べた」や、期限切れの食材の「🗑 廃棄」をタップすると追加されます。
      </Text>
    );
  }

  const monthLabel = (key: string) => {
    const [y, m] = key.split('-');
    return `${y}年${parseInt(m, 10)}月`;
  };

  return (
    <View>
      {grouped.map(([monthKey, records]) => {
        const discardedCount = records.filter((r) => r.discarded).length;
        return (
          <View key={monthKey} style={styles.monthBlock}>
            <Text style={styles.monthTitle}>
              {monthLabel(monthKey)} ・ {records.length}件
              {discardedCount > 0 && `(うち廃棄 ${discardedCount}件)`}
            </Text>
            {records.map((record) => {
              const genre = primaryGenre(record);
              return (
                <View key={record.id} style={styles.row}>
                  <View style={[styles.icon, { backgroundColor: genre?.bg ?? COLORS.background }]}>
                    <Text style={{ fontSize: 16 }}>{genre?.emoji ?? '📦'}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.name}>
                      {record.name}
                      {record.eatenCount > 1 && (
                        <Text style={styles.count}> ×{record.eatenCount}個</Text>
                      )}
                    </Text>
                    <View style={styles.genreRow}>
                      {record.genres.map((gid) => {
                        const g = GENRE_MAP[gid];
                        if (!g) return null;
                        return (
                          <View key={gid} style={[styles.genreBadge, { backgroundColor: g.bg }]}>
                            <Text style={[styles.genreBadgeText, { color: g.color }]}>{g.label}</Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                  <View style={styles.rightCol}>
                    <Text style={[styles.eatenLabel, record.discarded && styles.discardedLabel]}>
                      {record.discarded ? '🗑 廃棄した日' : '食べた日'}
                    </Text>
                    <Text style={styles.eatenDate}>{record.eatenAt.replace(/-/g, '/')}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() =>
                      confirmDestructive('履歴を削除', `「${record.name}」の履歴を削除します。`, () =>
                        onDelete(record.id)
                      )
                    }
                  >
                    <Text style={styles.deleteText}>✕</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    textAlign: 'center',
    color: COLORS.subtext,
    marginTop: 40,
    lineHeight: 22,
    fontSize: 13,
  },
  monthBlock: {
    marginBottom: 16,
  },
  monthTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.subtext,
    marginBottom: 8,
    paddingLeft: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 11,
    marginBottom: 8,
  },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  count: {
    fontSize: 12,
    color: COLORS.subtext,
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
  rightCol: {
    alignItems: 'flex-end',
  },
  eatenLabel: {
    fontSize: 10,
    color: COLORS.subtext,
  },
  discardedLabel: {
    color: COLORS.red,
    fontWeight: '700',
  },
  eatenDate: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: '600',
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
