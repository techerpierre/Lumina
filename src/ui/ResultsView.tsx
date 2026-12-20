import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInUp, ZoomIn } from 'react-native-reanimated';
import { getWallpaper } from '../content/wallpapers';
import { formatSpeed } from '../engine/progress';
import type { TierCount } from '../engine/progress';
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
  stars,
  crowns,
  speed,
  bestScore,
  isRecord,
  onReplay,
  onLibrary,
}: {
  title: string;
  wallpaperId: string;
  difficulty: Difficulty;
  score: ScoreState;
  accuracy: number;
  rank: Rank;
  stars: TierCount;
  crowns: TierCount;
  speed: number;
  bestScore: number;
  isRecord: boolean;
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
        {isRecord ? <Text style={[styles.record, { color: theme.hit }]}>{copy.newRecord}</Text> : null}
        <Animated.Text entering={ZoomIn.delay(120).springify()} style={[styles.rank, { color: rankColor[rank] }]}>
          {rank}
        </Animated.Text>
        <Animated.Text entering={FadeInUp.delay(180)} style={styles.score}>
          {formatScore(shown)}
        </Animated.Text>
        <Text style={styles.scoreLabel}>{copy.score}</Text>
        <Text style={styles.bestLine}>
          {copy.best} · {formatScore(bestScore)}
        </Text>
        <Animated.View entering={FadeInUp.delay(220)} style={styles.medals}>
          <Medal label={copy.stars} value={`${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`} />
          <Medal label={copy.crowns} value={`${'♛'.repeat(crowns)}${'♡'.repeat(3 - crowns)}`} />
        </Animated.View>
        <Animated.View entering={FadeInUp.delay(260)} style={styles.grid}>
          <Stat label={copy.accuracy} value={formatPercent(accuracy)} />
          <Stat label={copy.maxCombo} value={String(score.maxCombo)} />
          <Stat label={copy.speed} value={`x${formatSpeed(speed)}`} />
          <Stat label={judgmentLabel.parfait} value={String(score.parfait)} />
          <Stat label={judgmentLabel.super} value={String(score.super)} />
          <Stat label={judgmentLabel.good} value={String(score.good)} />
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

function Medal({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.medal}>
      <Text style={styles.medalValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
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
    fontFamily: 'Outfit_700Bold',
    fontSize: 36,
  },
  record: {
    fontFamily: 'Syne_700Bold',
    fontSize: 16,
    letterSpacing: 0.4,
  },
  bestLine: {
    color: 'rgba(255,255,255,0.72)',
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    marginTop: 4,
  },
  medals: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
  },
  medal: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  medalValue: {
    color: '#ffe08a',
    fontSize: 22,
    letterSpacing: 2,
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
    fontFamily: 'Outfit_700Bold',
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
