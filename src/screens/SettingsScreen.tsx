import React, { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import {
  ACTIVITY_LABELS,
  ACTIVITY_LEVELS,
  AGE_GROUPS,
  AGE_LABELS,
  SEX_LABELS,
  UPPER_LIMIT_KEYS,
} from '../data/nutrientTargets';
import { listPhotos } from '../storage/photoStore';
import { useSettings } from '../storage/SettingsContext';
import { exportBackup, pickAndImportBackup } from '../storage/transfer';
import { COLORS } from '../theme';
import { NUTRIENT_KEYS, NUTRIENT_LABELS, NUTRIENT_UNITS } from '../types';
import { confirmDestructive } from '../utils/confirm';

function formatTarget(value: number): string {
  return value >= 100 ? String(Math.round(value)) : String(Math.round(value * 10) / 10);
}

const RETENTION_CHOICES: { label: string; days: number | null }[] = [
  { label: '30日', days: 30 },
  { label: '90日', days: 90 },
  { label: '180日', days: 180 },
  { label: '1年', days: 365 },
  { label: 'しない', days: null },
];

export default function SettingsScreen() {
  const {
    profile,
    targets,
    updateProfile,
    hasGeminiKey,
    geminiKeyHint,
    setGeminiApiKey,
    photoRetentionDays,
    setPhotoRetentionDays,
  } = useSettings();
  const [keyDraft, setKeyDraft] = useState('');
  const [keySaved, setKeySaved] = useState(false);
  const [includePhotos, setIncludePhotos] = useState(true);
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferMsg, setTransferMsg] = useState('');
  const [photoUsage, setPhotoUsage] = useState('');

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    listPhotos()
      .then((photos) => {
        const mb = photos.reduce((sum, p) => sum + p.bytes, 0) / 1024 / 1024;
        setPhotoUsage(`保存中の写真: ${photos.length}枚(約${mb.toFixed(1)}MB)`);
      })
      .catch((e) => console.warn('写真の容量を確認できませんでした', e));
  }, []);

  const handleExport = async () => {
    setTransferBusy(true);
    setTransferMsg('');
    try {
      const msg = await exportBackup(includePhotos);
      setTransferMsg(`✅ エクスポート完了。${msg}`);
    } catch (e) {
      setTransferMsg(`⚠️ エクスポートに失敗しました: ${e instanceof Error ? e.message : e}`);
    } finally {
      setTransferBusy(false);
    }
  };

  const handleImport = () => {
    confirmDestructive(
      'データを取り込み',
      'バックアップファイルの内容でこの端末のデータを上書きします(記録・在庫・マイ献立・オリジナル食品・設定)。よろしいですか?',
      async () => {
        setTransferBusy(true);
        setTransferMsg('');
        try {
          const count = await pickAndImportBackup();
          if (count === null) {
            setTransferMsg('キャンセルしました。');
          } else if (Platform.OS === 'web') {
            setTransferMsg('✅ 取り込み完了。画面を再読み込みします…');
            setTimeout(() => window.location.reload(), 1200);
          } else {
            setTransferMsg('✅ 取り込み完了。アプリを一度閉じて開き直すと反映されます。');
          }
        } catch (e) {
          setTransferMsg(`⚠️ 取り込みに失敗しました: ${e instanceof Error ? e.message : e}`);
        } finally {
          setTransferBusy(false);
        }
      }
    );
  };

  const saveKey = () => {
    if (!keyDraft.trim()) return;
    setGeminiApiKey(keyDraft);
    setKeyDraft(''); // 保存後は入力欄を空にし、キーを画面に残さない
    setKeySaved(true);
    setTimeout(() => setKeySaved(false), 2000);
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.sectionTitle}>AI連携(Gemini・無料枠あり)</Text>
      <View style={styles.aiCard}>
        <Text style={styles.aiStatus}>
          現在:{' '}
          {hasGeminiKey ? (
            <Text style={{ color: COLORS.green, fontWeight: '700' }}>
              AIモード(設定済み ****{geminiKeyHint})
            </Text>
          ) : (
            <Text style={{ color: COLORS.yellow, fontWeight: '700' }}>デモモード(キー未設定)</Text>
          )}
        </Text>
        <Text style={styles.aiNote}>
          Google AI Studio(aistudio.google.com)で無料のAPIキーを取得して貼り付けると、
          写真からの具材・栄養素判定と献立提案が本物のAI(Gemini)になります。
          保存したキーは二度と表示されません(変更するには新しいキーを貼り付けて保存)。
        </Text>
        <TextInput
          style={styles.keyInput}
          placeholder={hasGeminiKey ? '変更する場合は新しいキーを貼り付け' : 'Gemini APIキーを貼り付け(AIza...)'}
          placeholderTextColor={COLORS.subtext}
          value={keyDraft}
          onChangeText={setKeyDraft}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />
        <View style={styles.keyButtons}>
          <TouchableOpacity
            style={[styles.keySaveButton, !keyDraft.trim() && !keySaved && { opacity: 0.4 }]}
            disabled={!keyDraft.trim() && !keySaved}
            onPress={saveKey}
          >
            <Text style={styles.keySaveText}>{keySaved ? '✓ 保存しました' : 'キーを保存'}</Text>
          </TouchableOpacity>
          {hasGeminiKey && (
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
          キーは端末の暗号化領域(iOSはKeychain)にのみ保存され、画面には再表示されません。無料枠には1日あたりの回数制限があります。上限到達・通信失敗時は自動的にデモ判定に切り替わります。
        </Text>
      </View>

      <Text style={styles.sectionTitle}>写真の自動整理</Text>
      <View style={styles.aiCard}>
        <Text style={styles.aiNote}>
          選んだ期間より古い記録の写真を、アプリ起動時に自動で削除します(カロリー・栄養素などの記録は残ります)。容量の節約になります。
        </Text>
        <View style={styles.retentionRow}>
          {RETENTION_CHOICES.map((c) => {
            const active = photoRetentionDays === c.days;
            return (
              <TouchableOpacity
                key={c.label}
                style={[styles.retentionChip, active && styles.retentionChipActive]}
                onPress={() => setPhotoRetentionDays(c.days)}
              >
                <Text style={[styles.retentionText, active && styles.retentionTextActive]}>
                  {c.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={styles.aiSmallNote}>
          現在:{' '}
          {photoRetentionDays === null
            ? '自動整理しない(写真をずっと保存)'
            : `${photoRetentionDays}日より古い写真を自動削除`}
        </Text>
        {!!photoUsage && <Text style={styles.aiSmallNote}>{photoUsage}</Text>}
      </View>

      <Text style={styles.sectionTitle}>データの引継ぎ</Text>
      <View style={styles.aiCard}>
        <Text style={styles.aiNote}>
          記録・在庫・マイ献立・オリジナル食品・設定を1つのバックアップファイルに書き出し、
          別の端末(またはPWA版⇔Expo Go版)で読み込めます。AirDropや「ファイル」アプリ経由で受け渡してください。
        </Text>
        <TouchableOpacity
          style={styles.photoToggleRow}
          onPress={() => setIncludePhotos((v) => !v)}
        >
          <View style={[styles.checkbox, includePhotos && styles.checkboxActive]}>
            {includePhotos && <Text style={styles.checkboxMark}>✓</Text>}
          </View>
          <Text style={styles.photoToggleText}>
            写真も含める(ファイルが大きくなります)
          </Text>
        </TouchableOpacity>
        <View style={styles.keyButtons}>
          <TouchableOpacity
            style={[styles.keySaveButton, transferBusy && { opacity: 0.4 }]}
            disabled={transferBusy}
            onPress={handleExport}
          >
            <Text style={styles.keySaveText}>📤 エクスポート</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.importButton, transferBusy && { opacity: 0.4 }]}
            disabled={transferBusy}
            onPress={handleImport}
          >
            <Text style={styles.importText}>📥 インポート</Text>
          </TouchableOpacity>
        </View>
        {transferBusy && <Text style={styles.aiSmallNote}>処理中…</Text>}
        {!!transferMsg && <Text style={styles.transferMsg}>{transferMsg}</Text>}
        <Text style={styles.aiSmallNote}>
          インポートはこの端末のデータを上書きします。Gemini APIキーは安全のため引き継がれません(端末ごとに設定)。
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
  retentionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  retentionChip: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  retentionChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  retentionText: {
    fontSize: 13,
    color: COLORS.subtext,
    fontWeight: '600',
  },
  retentionTextActive: {
    color: '#fff',
  },
  photoToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  checkboxMark: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  photoToggleText: {
    fontSize: 13,
    color: COLORS.text,
  },
  importButton: {
    backgroundColor: COLORS.greenSoft,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  importText: {
    color: COLORS.green,
    fontSize: 12,
    fontWeight: '700',
  },
  transferMsg: {
    fontSize: 12,
    color: COLORS.text,
    lineHeight: 18,
    marginBottom: 6,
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
