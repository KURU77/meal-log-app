import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import {
  ACTIVITY_LABELS,
  ACTIVITY_LEVELS,
  AGE_GROUPS,
  AGE_LABELS,
  SEX_LABELS,
  UPPER_LIMIT_KEYS,
} from '../data/nutrientTargets';
import { useSettings } from '../storage/SettingsContext';
import { COLORS } from '../theme';
import { NUTRIENT_KEYS, NUTRIENT_LABELS, NUTRIENT_UNITS } from '../types';

function formatTarget(value: number): string {
  return value >= 100 ? String(Math.round(value)) : String(Math.round(value * 10) / 10);
}

export default function SettingsScreen() {
  const { profile, targets, updateProfile, geminiApiKey, setGeminiApiKey } = useSettings();
  const [keyDraft, setKeyDraft] = useState(geminiApiKey);
  const [keySaved, setKeySaved] = useState(false);

  const saveKey = () => {
    setGeminiApiKey(keyDraft);
    setKeySaved(true);
    setTimeout(() => setKeySaved(false), 2000);
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.sectionTitle}>AI連携(Gemini・無料枠あり)</Text>
      <View style={styles.aiCard}>
        <Text style={styles.aiStatus}>
          現在:{' '}
          {geminiApiKey ? (
            <Text style={{ color: COLORS.green, fontWeight: '700' }}>AIモード(Gemini)</Text>
          ) : (
            <Text style={{ color: COLORS.yellow, fontWeight: '700' }}>デモモード(キー未設定)</Text>
          )}
        </Text>
        <Text style={styles.aiNote}>
          Google AI Studio(aistudio.google.com)で無料のAPIキーを取得して貼り付けると、
          写真からの具材・栄養素判定と献立提案が本物のAI(Gemini)になります。
        </Text>
        <TextInput
          style={styles.keyInput}
          placeholder="Gemini APIキーを貼り付け(AIza...)"
          placeholderTextColor={COLORS.subtext}
          value={keyDraft}
          onChangeText={setKeyDraft}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <View style={styles.keyButtons}>
          <TouchableOpacity style={styles.keySaveButton} onPress={saveKey}>
            <Text style={styles.keySaveText}>{keySaved ? '✓ 保存しました' : 'キーを保存'}</Text>
          </TouchableOpacity>
          {geminiApiKey !== '' && (
            <TouchableOpacity
              style={styles.keyClearButton}
              onPress={() => {
                setKeyDraft('');
                setGeminiApiKey('');
              }}
            >
              <Text style={styles.keyClearText}>キーを削除</Text>
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.aiSmallNote}>
          キーはこの端末内にのみ保存されます。無料枠には回数制限(1日あたり)があります。上限に達した場合や通信に失敗した場合は自動的にデモ判定に切り替わります。
        </Text>
      </View>

      <Text style={styles.sectionTitle}>あなたの情報</Text>
      <Text style={styles.sectionNote}>
        性別・年齢・活動量に合わせて、栄養タブと献立提案で使う1日の目標値を計算します。
      </Text>

      <Text style={styles.fieldLabel}>性別</Text>
      <View style={styles.chipRow}>
        {(['male', 'female'] as const).map((sex) => (
          <TouchableOpacity
            key={sex}
            style={[styles.chip, profile.sex === sex && styles.chipActive]}
            onPress={() => updateProfile({ sex })}
          >
            <Text style={[styles.chipText, profile.sex === sex && styles.chipTextActive]}>
              {SEX_LABELS[sex]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.fieldLabel}>年齢</Text>
      <View style={styles.chipRow}>
        {AGE_GROUPS.map((age) => (
          <TouchableOpacity
            key={age}
            style={[styles.chip, profile.ageGroup === age && styles.chipActive]}
            onPress={() => updateProfile({ ageGroup: age })}
          >
            <Text style={[styles.chipText, profile.ageGroup === age && styles.chipTextActive]}>
              {AGE_LABELS[age]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.fieldLabel}>身体活動レベル</Text>
      <View style={styles.activityColumn}>
        {ACTIVITY_LEVELS.map((level) => (
          <TouchableOpacity
            key={level}
            style={[styles.activityRow, profile.activityLevel === level && styles.activityRowActive]}
            onPress={() => updateProfile({ activityLevel: level })}
          >
            <Text
              style={[
                styles.activityLabel,
                profile.activityLevel === level && styles.activityLabelActive,
              ]}
            >
              {ACTIVITY_LABELS[level].label}
            </Text>
            <Text style={styles.activityDesc}>{ACTIVITY_LABELS[level].desc}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.sectionTitle}>1日の目標値</Text>
      <View style={styles.targetsCard}>
        {NUTRIENT_KEYS.map((key) => (
          <View key={key} style={styles.targetRow}>
            <Text style={styles.targetName}>{NUTRIENT_LABELS[key]}</Text>
            <Text style={styles.targetValue}>
              {UPPER_LIMIT_KEYS.includes(key) ? '上限 ' : ''}
              {formatTarget(targets[key])} {NUTRIENT_UNITS[key]}
            </Text>
          </View>
        ))}
      </View>
      <Text style={styles.note}>
        目標値は「日本人の食事摂取基準」を参考にした概算です。持病や妊娠・授乳などがある場合は医師・管理栄養士の指導を優先してください。
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 32,
  },
  aiCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 18,
  },
  aiStatus: {
    fontSize: 13,
    color: COLORS.text,
    marginBottom: 6,
  },
  aiNote: {
    fontSize: 12,
    color: COLORS.subtext,
    lineHeight: 18,
    marginBottom: 10,
  },
  keyInput: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.text,
    marginBottom: 8,
  },
  keyButtons: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  keySaveButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  keySaveText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  keyClearButton: {
    backgroundColor: COLORS.redSoft,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  keyClearText: {
    color: COLORS.red,
    fontSize: 12,
    fontWeight: '600',
  },
  aiSmallNote: {
    fontSize: 10,
    color: COLORS.subtext,
    lineHeight: 15,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 6,
    marginTop: 8,
  },
  sectionNote: {
    fontSize: 12,
    color: COLORS.subtext,
    lineHeight: 18,
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
    marginTop: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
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
  activityColumn: {
    gap: 8,
    marginBottom: 18,
  },
  activityRow: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  activityRowActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentSoft,
  },
  activityLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  activityLabelActive: {
    color: COLORS.accent,
  },
  activityDesc: {
    fontSize: 12,
    color: COLORS.subtext,
    marginTop: 2,
  },
  targetsCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginBottom: 12,
  },
  targetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  targetName: {
    fontSize: 14,
    color: COLORS.text,
  },
  targetValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  note: {
    fontSize: 11,
    color: COLORS.subtext,
    lineHeight: 17,
  },
});
