import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { addDaysToKey, todayKey } from '../logic/nutrition';
import { COLORS } from '../theme';

interface Props {
  label: string;
  value: string | null; // YYYY-MM-DD(null=未記録)
  onChange: (value: string | null) => void;
  /** ラベル右に出す補足(例: 開封から3日) */
  hint?: string;
  /** これより後の日付は選べない(購入日・開封日は今日まで) */
  max?: string;
  showToday?: boolean;
}

/** 任意入力の日付欄。Webは標準の日付ピッカー、ネイティブは±1日ボタンで調整する */
export default function DateField({ label, value, onChange, hint, max, showToday = false }: Props) {
  // 手入力の途中経過(西暦が「0002」の状態など)を確定させないため、表示用の値を分けて持つ
  const [draft, setDraft] = useState(value ?? '');
  useEffect(() => setDraft(value ?? ''), [value]);

  const isAllowed = (key: string) => key >= '2000-01-01' && (!max || key <= max);

  const handleInput = (text: string) => {
    setDraft(text);
    if (text === '') onChange(null);
    else if (isAllowed(text)) onChange(text);
  };

  const step = (days: number) => {
    const next = addDaysToKey(value ?? todayKey(), days);
    if (isAllowed(next)) onChange(next);
  };
  const canStepForward = !max || addDaysToKey(value ?? todayKey(), 1) <= max;

  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {!!hint && <Text style={styles.hint}>{hint}</Text>}
      </View>
      <View style={styles.row}>
        {Platform.OS === 'web' ? (
          <input
            type="date"
            aria-label={label}
            value={draft}
            max={max}
            onChange={(e) => handleInput(e.target.value)}
            onBlur={() => setDraft(value ?? '')}
            style={webInputStyle}
          />
        ) : (
          <View style={styles.nativeValue}>
            <Text style={styles.nativeText}>{value ? value.replace(/-/g, '/') : '未記録'}</Text>
          </View>
        )}
        <TouchableOpacity
          style={styles.button}
          accessibilityLabel={`${label}を1日前にする`}
          onPress={() => step(-1)}
        >
          <Text style={styles.buttonText}>−</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, !canStepForward && styles.disabled]}
          accessibilityLabel={`${label}を1日後にする`}
          disabled={!canStepForward}
          onPress={() => step(1)}
        >
          <Text style={styles.buttonText}>＋</Text>
        </TouchableOpacity>
        {showToday && (
          <TouchableOpacity
            style={styles.button}
            accessibilityLabel={`${label}を今日にする`}
            onPress={() => onChange(todayKey())}
          >
            <Text style={styles.buttonText}>今日</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.button, styles.clearButton, !value && styles.disabled]}
          accessibilityLabel={`${label}を消す`}
          disabled={!value}
          onPress={() => onChange(null)}
        >
          <Text style={[styles.buttonText, styles.clearText]}>✕</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const webInputStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
  height: 36,
  boxSizing: 'border-box',
  padding: '0 8px',
  borderRadius: 8,
  border: `1px solid ${COLORS.border}`,
  backgroundColor: COLORS.background,
  color: COLORS.text,
  fontFamily: 'inherit',
  fontSize: 16, // 16px未満だとiOSで入力時に画面が拡大される
  WebkitAppearance: 'none',
};

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 12,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.subtext,
  },
  hint: {
    fontSize: 12,
    color: COLORS.subtext,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nativeValue: {
    flex: 1,
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  nativeText: {
    fontSize: 14,
    color: COLORS.text,
  },
  button: {
    minWidth: 32,
    height: 36,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  clearButton: {
    backgroundColor: COLORS.redSoft,
  },
  clearText: {
    color: COLORS.red,
  },
  disabled: {
    opacity: 0.35,
  },
});
