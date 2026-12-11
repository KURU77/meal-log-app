import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { sumDay, toDateKey, todayKey } from '../logic/nutrition';
import { diffLabel, getExpiryStatus, PantryItem, sortByExpiry } from '../pantry/core';
import { usePantry } from '../storage/PantryContext';
import { useRecords } from '../storage/RecordsContext';
import { COLORS } from '../theme';
import { MEAL_LABELS, MEAL_TYPES, MealType } from '../types';

interface Props {
  /** 日付をタップしたとき(記録タブへ移動する) */
  onSelectDate: (date: string) => void;
}

const MEAL_DOT_COLORS: Record<MealType, string> = {
  breakfast: COLORS.yellow,
  lunch: COLORS.accent,
  dinner: COLORS.blue,
  snack: COLORS.green,
};

const WEEKDAY_HEADERS = ['日', '月', '火', '水', '木', '金', '土'];

/** 月のカレンダーセル(週ごと)。月外は null */
function buildWeeks(year: number, month: number): (Date | null)[][] {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export default function CalendarScreen({ onSelectDate }: Props) {
  const { records } = useRecords();
  const { items: pantryItems } = usePantry();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0始まり

  const today = todayKey();
  const weeks = buildWeeks(year, month);

  // 在庫食材の賞味期限マップ(日付キー → 食材リスト)
  const expiryMap = useMemo(() => {
    const map: Record<string, PantryItem[]> = {};
    for (const item of pantryItems) {
      if (!item.expiryDate) continue; // 期限不明の在庫はカレンダーに出さない
      (map[item.expiryDate] ??= []).push(item);
    }
    return map;
  }, [pantryItems]);

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthExpiring = useMemo(
    () => sortByExpiry(pantryItems).filter((i) => i.expiryDate.startsWith(monthPrefix)),
    [pantryItems, monthPrefix]
  );

  const moveMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  const recordedDaysInMonth = weeks
    .flat()
    .filter((d): d is Date => !!d)
    .filter((d) => {
      const day = records[toDateKey(d)];
      return day && MEAL_TYPES.some((m) => day[m] && day[m]!.foods.length > 0);
    }).length;

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.monthNav}>
        <TouchableOpacity style={styles.navButton} onPress={() => moveMonth(-1)}>
          <Text style={styles.navText}>◀</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            setYear(now.getFullYear());
            setMonth(now.getMonth());
          }}
        >
          <Text style={styles.monthTitle}>
            {year}年{month + 1}月
          </Text>
          <Text style={styles.monthHint}>タップで今月へ</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navButton} onPress={() => moveMonth(1)}>
          <Text style={styles.navText}>▶</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAY_HEADERS.map((w, i) => (
          <Text
            key={w}
            style={[
              styles.weekHeader,
              i === 0 && { color: COLORS.red },
              i === 6 && { color: COLORS.blue },
            ]}
          >
            {w}
          </Text>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} style={styles.weekRow}>
          {week.map((date, di) => {
            if (!date) return <View key={di} style={styles.dayCell} />;
            const key = toDateKey(date);
            const day = records[key];
            const totals = sumDay(day);
            const isToday = key === today;
            const expiring = expiryMap[key];
            return (
              <TouchableOpacity
                key={di}
                style={[styles.dayCell, styles.dayCellActive, isToday && styles.dayCellToday]}
                onPress={() => onSelectDate(key)}
              >
                <Text style={[styles.dayNumber, isToday && styles.dayNumberToday]}>
                  {date.getDate()}
                </Text>
                <View style={styles.dotsRow}>
                  {MEAL_TYPES.map((m) =>
                    day?.[m] && day[m]!.foods.length > 0 ? (
                      <View
                        key={m}
                        style={[styles.dot, { backgroundColor: MEAL_DOT_COLORS[m] }]}
                      />
                    ) : (
                      <View key={m} style={[styles.dot, styles.dotEmpty]} />
                    )
                  )}
                </View>
                <Text style={styles.dayKcal}>
                  {totals.energy > 0 ? `${Math.round(totals.energy)}` : ' '}
                </Text>
                {expiring && (
                  <Text style={[styles.expiryBadge, { color: getExpiryStatus(key).color }]}>
                    ⏰{expiring.length}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      ))}

      <View style={styles.legend}>
        {MEAL_TYPES.map((m) => (
          <View key={m} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: MEAL_DOT_COLORS[m] }]} />
            <Text style={styles.legendText}>{MEAL_LABELS[m]}</Text>
          </View>
        ))}
        <Text style={styles.legendText}>・数字はkcal・⏰は在庫の賞味期限</Text>
      </View>

      <Text style={styles.summary}>
        {month + 1}月の記録日数: {recordedDaysInMonth}日
      </Text>
      <Text style={styles.hint}>日付をタップするとその日の記録画面に移動します。</Text>

      {monthExpiring.length > 0 && (
        <View style={styles.expiryCard}>
          <Text style={styles.expiryTitle}>
            ⏰ {month + 1}月に賞味期限が来る在庫({monthExpiring.length}件)
          </Text>
          {monthExpiring.map((item) => {
            const status = getExpiryStatus(item.expiryDate);
            return (
              <View key={item.id} style={styles.expiryRow}>
                <Text style={styles.expiryName} numberOfLines={1}>
                  {item.name}
                  {item.qty > 1 && <Text style={styles.expiryQty}> ×{item.qty}</Text>}
                </Text>
                <Text style={styles.expiryDate}>{item.expiryDate.replace(/-/g, '/')}</Text>
                <Text style={[styles.expiryStatus, { color: status.color }]}>
                  {diffLabel(status.diff)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 12,
    paddingBottom: 32,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginBottom: 10,
  },
  navButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navText: {
    color: COLORS.accent,
    fontSize: 16,
  },
  monthTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  monthHint: {
    fontSize: 10,
    color: COLORS.subtext,
    textAlign: 'center',
    marginTop: 2,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekHeader: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.subtext,
    paddingVertical: 4,
  },
  dayCell: {
    flex: 1,
    minHeight: 64,
    margin: 1,
    borderRadius: 8,
    alignItems: 'center',
    paddingTop: 4,
  },
  dayCellActive: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dayCellToday: {
    borderColor: COLORS.accent,
    borderWidth: 2,
    backgroundColor: COLORS.accentSoft,
  },
  dayNumber: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  dayNumberToday: {
    color: COLORS.accent,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 3,
    marginTop: 3,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotEmpty: {
    backgroundColor: COLORS.border,
  },
  dayKcal: {
    fontSize: 9,
    color: COLORS.subtext,
    marginTop: 2,
  },
  expiryBadge: {
    fontSize: 8,
    fontWeight: '700',
    marginTop: 1,
  },
  expiryCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginTop: 14,
  },
  expiryTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  expiryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 5,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  expiryName: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '600',
  },
  expiryQty: {
    fontSize: 11,
    color: COLORS.subtext,
    fontWeight: '400',
  },
  expiryDate: {
    fontSize: 11,
    color: COLORS.subtext,
  },
  expiryStatus: {
    fontSize: 11,
    fontWeight: '700',
    minWidth: 56,
    textAlign: 'right',
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    paddingHorizontal: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendText: {
    fontSize: 11,
    color: COLORS.subtext,
  },
  summary: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 12,
    paddingHorizontal: 4,
  },
  hint: {
    fontSize: 11,
    color: COLORS.subtext,
    marginTop: 4,
    paddingHorizontal: 4,
  },
});
