import React, { useEffect, useState } from 'react';
import { Image, ImageStyle, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { getPhoto, isStoredPhoto } from '../storage/photoStore';
import { COLORS } from '../theme';

interface Props {
  uri: string;
  style: StyleProp<ImageStyle>;
}

/** 保存済みの写真を表示する(Web版の `idb:` 参照は画像データを取り出してから表示) */
export default function StoredImage({ uri, style }: Props) {
  const [loaded, setLoaded] = useState<{ uri: string; src: string | null } | null>(null);

  useEffect(() => {
    if (!isStoredPhoto(uri)) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    getPhoto(uri)
      .catch((e) => {
        console.warn('写真の読み込みに失敗しました', e);
        return null;
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = blob ? URL.createObjectURL(blob) : null;
        setLoaded({ uri, src: objectUrl });
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [uri]);

  if (!isStoredPhoto(uri)) {
    return <Image source={{ uri }} style={style} resizeMode="cover" />;
  }
  const current = loaded?.uri === uri ? loaded : null;
  if (current?.src) {
    return <Image source={{ uri: current.src }} style={style} resizeMode="cover" />;
  }
  return (
    <View style={[style as StyleProp<ViewStyle>, styles.placeholder]}>
      {current && <Text style={styles.text}>写真なし</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 10,
    color: COLORS.subtext,
  },
});
