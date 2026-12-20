import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WallpaperId } from '../../content/wallpapers';
import { getWallpaper } from '../../content/wallpapers';
import type { Difficulty } from '../../engine/types';
import { copy } from '../../i18n/fr';
import { bestOf, noteCount } from '../../model/track';
import { useLibrary } from '../../state/LibraryContext';
import { formatDuration, formatPercent, formatScore } from '../../ui/format';
import { DifficultyPicker, WallpaperPicker } from '../../ui/Pickers';
import { rankColor } from '../../ui/ranks';
import { ThemeBackground } from '../../ui/ThemeBackground';

export default function TrackScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const trackId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tracks, issues, updateTrack, removeTrack, retry } = useLibrary();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const track = tracks.find((item) => item.id === trackId);

  if (!track) {
    return (
      <View style={styles.missing}>
        <Text style={styles.missingText}>{copy.missing}</Text>
        <Pressable onPress={() => router.replace('/')}>
          <Text style={styles.link}>{copy.libraryBack}</Text>
        </Pressable>
      </View>
    );
  }

  const theme = getWallpaper(track.wallpaperId);
  const best = bestOf(track);
  const issue = issues[track.id] ?? track.failure;
  const ready = track.prepared && !issue;

  const setDifficulty = (selectedDifficulty: Difficulty) => {
    void updateTrack(track.id, { selectedDifficulty });
  };
  const setWallpaper = (wallpaperId: WallpaperId) => {
    void updateTrack(track.id, { wallpaperId });
  };
  const remove = () => {
    void removeTrack(track.id).then(() => router.replace('/'));
  };

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ animation: 'slide_from_right' }} />
      <ThemeBackground wallpaperId={track.wallpaperId} />
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 28,
          paddingHorizontal: 20,
          gap: 18,
        }}
      >
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>‹ {copy.back}</Text>
        </Pressable>
        <Text style={styles.kicker}>{track.origin === 'builtin' ? copy.builtin : copy.imported}</Text>
        <Text style={styles.title}>{track.title}</Text>
        <Text style={styles.subtitle}>{issue ?? track.subtitle}</Text>
        <View style={styles.stats}>
          <Mini label={copy.duration} value={formatDuration(track.durationMs)} />
          <Mini label={copy.bpm} value={String(Math.round(track.bpm))} />
          <Mini label={copy.notes} value={ready ? String(noteCount(track)) : '—'} />
          <Mini label={copy.rank} value={best?.rank ?? '—'} color={best ? rankColor[best.rank] : '#fff'} />
        </View>
        {best ? (
          <Text style={styles.best}>
            {copy.best} · {formatScore(best.score)} · {formatPercent(best.accuracy)} · {'★'.repeat(best.stars)}
            {'☆'.repeat(Math.max(0, 3 - best.stars))}
            {best.crowns > 0 ? ` · ${'♛'.repeat(best.crowns)}` : ''}
          </Text>
        ) : (
          <Text style={styles.best}>{issue ? copy.unavailable : ready ? copy.emptyScore : copy.preparing}</Text>
        )}
        <DifficultyPicker value={track.selectedDifficulty} onChange={setDifficulty} />
        <WallpaperPicker value={track.wallpaperId} onChange={setWallpaper} />
        <Pressable
          disabled={!ready}
          onPress={() => router.push(`/jeu/${track.id}`)}
          style={[styles.play, { backgroundColor: ready ? theme.hit : 'rgba(255,255,255,0.2)' }]}
        >
          <Text style={styles.playText}>{ready ? copy.play : issue ? copy.unavailable : copy.preparing}</Text>
        </Pressable>
        {issue && !track.audioUri?.startsWith('blob:') ? (
          <Pressable onPress={() => retry(track.id)} style={styles.textButton}>
            <Text style={styles.textButtonLabel}>{copy.retry}</Text>
          </Pressable>
        ) : null}
        {track.origin === 'imported' ? (
          confirmingDelete ? (
            <View style={styles.confirm}>
              <Text style={styles.confirmTitle}>{copy.deleteTitle}</Text>
              <Text style={styles.confirmBody}>{copy.deleteBody}</Text>
              <Pressable onPress={remove} style={styles.confirmDelete}>
                <Text style={styles.confirmDeleteText}>{copy.confirmDelete}</Text>
              </Pressable>
              <Pressable onPress={() => setConfirmingDelete(false)} style={styles.textButton}>
                <Text style={styles.textButtonLabel}>{copy.cancel}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => setConfirmingDelete(true)} style={styles.textButton}>
              <Text style={styles.delete}>{copy.delete}</Text>
            </Pressable>
          )
        ) : null}
      </ScrollView>
    </View>
  );
}

function Mini({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.mini}>
      <Text style={[styles.miniValue, color ? { color } : null]}>{value}</Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: '#07060f' },
  missing: { flex: 1, backgroundColor: '#07060f', alignItems: 'center', justifyContent: 'center', gap: 12 },
  missingText: { color: '#fff', fontFamily: 'Outfit_500Medium', fontSize: 16 },
  link: { color: '#fff', fontFamily: 'Syne_700Bold', fontSize: 18 },
  back: { color: '#fff', fontFamily: 'Outfit_600SemiBold', fontSize: 16 },
  kicker: {
    color: 'rgba(255,255,255,0.62)',
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    fontSize: 12,
  },
  title: { color: '#fff', fontFamily: 'Syne_800ExtraBold', fontSize: 40, lineHeight: 44 },
  subtitle: { color: 'rgba(255,255,255,0.75)', fontFamily: 'Outfit_400Regular', fontSize: 16, marginTop: -8 },
  stats: { flexDirection: 'row', gap: 8 },
  mini: {
    flex: 1,
    backgroundColor: 'rgba(8,6,16,0.5)',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  miniValue: { color: '#fff', fontFamily: 'Syne_700Bold', fontSize: 18 },
  miniLabel: { color: 'rgba(255,255,255,0.55)', fontFamily: 'Outfit_500Medium', fontSize: 11, marginTop: 2 },
  best: { color: 'rgba(255,255,255,0.8)', fontFamily: 'Outfit_500Medium', fontSize: 14 },
  play: { borderRadius: 999, paddingVertical: 16, alignItems: 'center' },
  playText: { color: '#1a1020', fontFamily: 'Syne_700Bold', fontSize: 18 },
  textButton: { alignItems: 'center', padding: 8 },
  textButtonLabel: { color: '#fff', fontFamily: 'Outfit_600SemiBold', fontSize: 15 },
  delete: { color: '#ffb4c0', fontFamily: 'Outfit_600SemiBold', fontSize: 15 },
  confirm: {
    gap: 8,
    padding: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(8,6,16,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  confirmTitle: { color: '#fff', fontFamily: 'Syne_700Bold', fontSize: 18 },
  confirmBody: { color: 'rgba(255,255,255,0.72)', fontFamily: 'Outfit_400Regular', fontSize: 14 },
  confirmDelete: { alignSelf: 'flex-start', backgroundColor: '#ffb4c0', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  confirmDeleteText: { color: '#2a1018', fontFamily: 'Syne_700Bold', fontSize: 15 },
});
