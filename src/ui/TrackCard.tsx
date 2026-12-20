import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { getWallpaper } from '../content/wallpapers';
import { copy, difficultyLabel } from '../i18n/fr';
import type { TrackRecord } from '../model/track';
import { bestOf, noteCount } from '../model/track';
import { formatDuration, formatPercent, formatScore } from './format';
import { rankColor } from './ranks';
import { ThemeArtwork } from './ThemeBackground';

export function TrackCard({
  track,
  index,
  issue,
  onPress,
}: {
  track: TrackRecord;
  index: number;
  issue?: string;
  onPress: () => void;
}) {
  const theme = getWallpaper(track.wallpaperId);
  const best = bestOf(track);
  const problem = issue ?? track.failure;
  const ready = track.prepared && !problem;
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 70).duration(520)}>
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
        <ThemeArtwork wallpaperId={track.wallpaperId} peaks={track.peaks} />
        <View style={styles.body}>
          <View style={styles.row}>
            <Text style={styles.kicker}>{track.origin === 'builtin' ? copy.builtin : copy.imported}</Text>
            <Text style={[styles.diff, { color: theme.accent }]}>{difficultyLabel[track.selectedDifficulty]}</Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {track.title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {problem ? problem : ready ? track.subtitle : copy.preparing}
          </Text>
          <Text style={styles.meta}>
            {formatDuration(track.durationMs)} · {Math.round(track.bpm)} {copy.bpm} ·{' '}
            {ready ? `${noteCount(track)} ${copy.notes.toLowerCase()}` : '—'}
          </Text>
          <View style={styles.scoreRow}>
            {best ? (
              <>
                <Text style={[styles.rank, { color: rankColor[best.rank] }]}>{best.rank}</Text>
                <Text style={styles.score}>{formatScore(best.score)}</Text>
                <Text style={styles.accuracy}>{formatPercent(best.accuracy)}</Text>
                <Text style={styles.medals}>
                  {'★'.repeat(best.stars)}
                  {'☆'.repeat(Math.max(0, 3 - best.stars))} {best.crowns > 0 ? '♛'.repeat(best.crowns) : ''}
                </Text>
              </>
            ) : (
              <Text style={styles.pending}>{problem ? copy.unavailable : ready ? copy.emptyScore : copy.preparing}</Text>
            )}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: 14,
    padding: 12,
    borderRadius: 28,
    backgroundColor: 'rgba(10, 8, 18, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  pressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.92,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kicker: {
    color: 'rgba(255,255,255,0.62)',
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  diff: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
  },
  title: {
    color: '#f7f3ff',
    fontFamily: 'Syne_700Bold',
    fontSize: 22,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.72)',
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
  },
  meta: {
    color: 'rgba(255,255,255,0.55)',
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    marginTop: 2,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 6,
  },
  rank: {
    fontFamily: 'Syne_800ExtraBold',
    fontSize: 20,
  },
  score: {
    color: '#fff',
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
  },
  accuracy: {
    color: 'rgba(255,255,255,0.6)',
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
  },
  medals: {
    color: '#ffe08a',
    fontSize: 12,
    letterSpacing: 0.5,
  },
  pending: {
    color: 'rgba(255,255,255,0.45)',
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
  },
});
