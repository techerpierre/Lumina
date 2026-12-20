import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '../i18n/fr';
import { session } from '../state/session';
import { titleFromFile } from '../audio/files';
import { useLibrary } from '../state/LibraryContext';
import { ThemeBackground } from '../ui/ThemeBackground';
import { TrackCard } from '../ui/TrackCard';

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { tracks, issues, booting } = useLibrary();
  const [busy, setBusy] = useState(false);

  const importTrack = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/*', 'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/aac', 'audio/flac'],
        copyToCacheDirectory: true,
        base64: false,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      session.setPending({ asset, title: titleFromFile(asset.name) });
      router.push('/analyse');
    } catch {
      Alert.alert(copy.app, copy.readError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <ThemeBackground wallpaperId="aurore" />
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 18,
          paddingBottom: insets.bottom + 28,
          paddingHorizontal: 18,
          gap: 14,
        }}
      >
        <Text style={styles.kicker}>{copy.library}</Text>
        <Text style={styles.title}>{copy.app}</Text>
        <Text style={styles.tagline}>{copy.tagline}</Text>
        <Text style={styles.local}>{copy.local}</Text>
        <Pressable onPress={() => void importTrack()} style={({ pressed }) => [styles.import, pressed && styles.pressed]}>
          <Text style={styles.importText}>{busy ? copy.analysis : copy.import}</Text>
        </Pressable>
        {booting && tracks.length === 0 ? <Text style={styles.local}>{copy.preparing}</Text> : null}
        {tracks.map((track, index) => (
          <TrackCard
            key={track.id}
            track={track}
            index={index}
            issue={issues[track.id]}
            onPress={() => router.push(`/morceau/${track.id}`)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#07060f',
  },
  kicker: {
    color: 'rgba(255,255,255,0.62)',
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: 2,
    textTransform: 'uppercase',
    fontSize: 12,
  },
  title: {
    color: '#fff',
    fontFamily: 'Syne_800ExtraBold',
    fontSize: 52,
    lineHeight: 54,
  },
  tagline: {
    color: '#f4eeff',
    fontFamily: 'Outfit_500Medium',
    fontSize: 18,
    marginTop: -4,
  },
  local: {
    color: 'rgba(255,255,255,0.58)',
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
  },
  import: {
    marginTop: 6,
    marginBottom: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#f4eeff',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  importText: {
    color: '#1a1030',
    fontFamily: 'Syne_700Bold',
    fontSize: 16,
  },
});
