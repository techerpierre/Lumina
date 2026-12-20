import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { bytesFromPicked, deleteAudio, extensionFor, persistAudio } from '../audio/files';
import { wallpaperForTrack } from '../content/wallpapers';
import { analyzeSamples } from '../engine/analyze';
import { DecodeFailure, decodeAudioBytes } from '../engine/decodeAudio';
import type { AnalysisResult } from '../engine/types';
import { ANALYSIS_VERSION } from '../engine/types';
import { analysisSteps, copy, decodeMessage } from '../i18n/fr';
import { emptyBest, type TrackRecord } from '../model/track';
import { useLibrary } from '../state/LibraryContext';
import { session } from '../state/session';
import { ThemeBackground } from '../ui/ThemeBackground';

export default function AnalyseScreen() {
  const router = useRouter();
  const { addTrack } = useLibrary();
  const [progress, setProgress] = useState(0.04);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState(copy.analysis);
  const bar = useSharedValue(0.04);
  const barStyle = useAnimatedStyle(() => ({ width: `${Math.max(4, bar.value * 100)}%` }));

  useEffect(() => {
    bar.value = withTiming(progress, { duration: 280 });
  }, [bar, progress]);

  useEffect(() => {
    const pending = session.peekPending();
    if (!pending) {
      router.replace('/');
      return;
    }
    setTitle(pending.title);
    let cancelled = false;
    let uri: string | undefined;
    (async () => {
      try {
        setProgress(0.08);
        const bytes = await bytesFromPicked(pending.asset);
        if (cancelled) return;
        const id = `imp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        uri = await persistAudio(id, bytes, extensionFor(pending.asset.name, pending.asset.mimeType));
        if (cancelled) {
          deleteAudio(uri);
          return;
        }
        setProgress(0.18);
        const pcm = await decodeAudioBytes(bytes);
        if (cancelled) {
          deleteAudio(uri);
          return;
        }
        const analysis = await analyzeSamples(pcm.samples, pcm.sampleRate, (ratio) => {
          if (!cancelled) setProgress(0.2 + ratio * 0.75);
        });
        if (cancelled) {
          deleteAudio(uri);
          return;
        }
        await addTrack(buildImported(id, pending.title, uri, analysis));
        session.clearPending();
        setProgress(1);
        if (!cancelled) router.replace(`/morceau/${id}`);
      } catch (caught) {
        if (uri) deleteAudio(uri);
        if (cancelled) return;
        if (caught instanceof DecodeFailure) setError(decodeMessage[caught.code]);
        else setError(copy.genericError);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [addTrack, router]);

  return (
    <View style={styles.root}>
      <ThemeBackground wallpaperId="ocean" />
      <View style={styles.card}>
        <Text style={styles.kicker}>{copy.analysis}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.hint}>{error ?? copy.analysisHint}</Text>
        <View style={styles.track}>
          <Animated.View style={[styles.fill, barStyle]} />
        </View>
        <View style={styles.steps}>
          {analysisSteps.map((step) => {
            const done = progress >= step.at;
            return (
              <Animated.Text key={step.label} entering={FadeIn.duration(300)} style={[styles.step, done && styles.stepDone]}>
                {done ? '●' : '○'} {step.label}
              </Animated.Text>
            );
          })}
        </View>
        {error ? (
          <Pressable onPress={() => router.replace('/')} style={styles.button}>
            <Text style={styles.buttonText}>{copy.libraryBack}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function buildImported(id: string, title: string, audioUri: string, analysis: AnalysisResult): TrackRecord {
  return {
    id,
    title,
    subtitle: copy.imported,
    origin: 'imported',
    audioUri,
    durationMs: analysis.durationMs,
    bpm: analysis.bpm,
    brightness: analysis.brightness,
    peaks: analysis.peaks,
    wallpaperId: wallpaperForTrack(analysis.bpm, analysis.brightness),
    selectedDifficulty: 'normal',
    prepared: true,
    analysisVersion: ANALYSIS_VERSION,
    failure: null,
    beatmaps: analysis.beatmaps,
    best: emptyBest(),
    createdAt: Date.now(),
  };
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07060f', alignItems: 'center', justifyContent: 'center', padding: 22 },
  card: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 28,
    padding: 22,
    gap: 12,
    backgroundColor: 'rgba(6, 10, 18, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  kicker: {
    color: 'rgba(255,255,255,0.6)',
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    fontSize: 12,
  },
  title: { color: '#fff', fontFamily: 'Syne_700Bold', fontSize: 28 },
  hint: { color: 'rgba(255,255,255,0.72)', fontFamily: 'Outfit_400Regular', fontSize: 14 },
  track: {
    height: 8,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: '#7af0ff', borderRadius: 99 },
  steps: { gap: 6, marginTop: 4 },
  step: { color: 'rgba(255,255,255,0.45)', fontFamily: 'Outfit_500Medium', fontSize: 14 },
  stepDone: { color: '#e8fff9' },
  button: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  buttonText: { color: '#102028', fontFamily: 'Syne_700Bold' },
});
