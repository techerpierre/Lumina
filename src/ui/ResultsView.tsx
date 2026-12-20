import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInUp, ZoomIn } from 'react-native-reanimated';
import { getWallpaper } from '../content/wallpapers';
import { copy, difficultyLabel, judgmentLabel } from '../i18n/fr';
import type { ScoreState } from '../engine/scoring';
import type { Difficulty, Rank } from '../engine/types';
import { formatPercent, formatScore } from './format';
import { rankColor } from './ranks';
import { ThemeBackground } from './ThemeBackground';

export function ResultsView({
  title,
  wallpaperId,
  difficulty,
  score,
  accuracy,
  rank,
  onReplay,
  onLibrary,
}: {
  title: string;
  wallpaperId: string;
  difficulty: Difficulty;
  score: ScoreState;
  accuracy: number;
  rank: Rank;
  onReplay: () => void;
  onLibrary: () => void;
}) {
  const theme = getWallpaper(wallpaperId);
  const insets = useSafeAreaInsets();
  const shown = useCountUp(score.score);
  return (
    <View style={styles.root}>
      <ThemeBackground wallpaperId={wallpaperId} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 28 },
        ]}
      >
        <Animated.Text entering={FadeInDown.duration(400)} style={styles.kicker}>
          {copy.results}
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(80).duration(500)} style={styles.title} numberOfLines={2}>
          {title}
        </Animated.Text>
        <Text style={[styles.diff, { color: theme.accent }]}>{difficultyLabel[difficulty]}</Text>
        <Animated.Text entering={ZoomIn.delay(120).springify()} style={[styles.rank, { color: rankColor[rank] }]}>
          {rank}
        </Animated.Text>
        <Animated.Text entering={FadeInUp.delay(180)} style={styles.score}>
          {formatScore(shown)}
        </Animated.Text>
        <Text style={styles.scoreLabel}>{copy.score}</Text>
        <Animated.View entering={FadeInUp.delay(240)} style={styles.grid}>
          <Stat label={copy.accuracy} value={formatPercent(accuracy)} />
          <Stat label={copy.maxCombo} value={String(score.maxCombo)} />
          <Stat label={judgmentLabel.parfait} value={String(score.parfait)} />
          <Stat label={judgmentLabel.bien} value={String(score.bien)} />
          <Stat label={judgmentLabel.rate} value={String(score.rate)} />
        </Animated.View>
        <Text style={styles.hint}>{copy.resultsHint}</Text>
        <Pressable onPress={onReplay} style={[styles.primary, { backgroundColor: theme.hit }]}>
          <Text style={styles.primaryText}>{copy.replay}</Text>
        </Pressable>
        <Pressable onPress={onLibrary} style={styles.secondary}>
          <Text style={styles.secondaryText}>{copy.libraryBack}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function useCountUp(target: number): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const steps = 24;
    let step = 0;
    const id = setInterval(() => {
      step += 1;
      setValue(Math.round((target * step) / steps));
      if (step >= steps) clearInterval(id);
    }, 28);
    return () => clearInterval(id);
  }, [target]);
  return value;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#07060f',
  },
  content: {
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  kicker: {
    color: 'rgba(255,255,255,0.66)',
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: 2,
    textTransform: 'uppercase',
    fontSize: 12,
  },
  title: {
    color: '#fff',
    fontFamily: 'Syne_700Bold',
    fontSize: 28,
    textAlign: 'center',
    marginTop: 8,
  },
  diff: {
    marginTop: 6,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
  },
  rank: {
    fontFamily: 'Syne_800ExtraBold',
    fontSize: 120,
    lineHeight: 124,
    marginTop: 4,
  },
  score: {
    color: '#fff',
    fontFamily: 'Syne_700Bold',
    fontSize: 36,
  },
  scoreLabel: {
    color: 'rgba(255,255,255,0.55)',
    fontFamily: 'Outfit_500Medium',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    fontSize: 12,
  },
  grid: {
    marginTop: 22,
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  stat: {
    width: '30%',
    minWidth: 96,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(8,6,16,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
  },
  statValue: {
    color: '#fff',
    fontFamily: 'Syne_700Bold',
    fontSize: 20,
  },
  statLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
    marginTop: 2,
    textAlign: 'center',
  },
  hint: {
    color: 'rgba(255,255,255,0.55)',
    fontFamily: 'Outfit_400Regular',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 18,
  },
  primary: {
    paddingHorizontal: 36,
    paddingVertical: 14,
    borderRadius: 999,
  },
  primaryText: {
    color: '#1a1020',
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
  },
  secondary: {
    marginTop: 8,
    padding: 12,
  },
  secondaryText: {
    color: '#fff',
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 16,
  },
});
