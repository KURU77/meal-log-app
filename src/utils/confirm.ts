import { Alert, Platform } from 'react-native';

/** 削除などの確認ダイアログ(Alert.alertはWeb未対応のためconfirmで代替) */
export function confirmDestructive(title: string, message: string, onOk: () => void): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`${title}\n${message}`)) onOk();
  } else {
    Alert.alert(title, message, [
      { text: 'キャンセル', style: 'cancel' },
      { text: 'OK', style: 'destructive', onPress: onOk },
    ]);
  }
}
