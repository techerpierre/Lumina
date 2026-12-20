import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { materializeSource, sourceUri, type PlaybackSource } from '../audio/files';
import { audioSourceFor } from '../content/starters';
import { getWallpaper } from '../content/wallpapers';
import { emptyPlay, pressLane, releaseLane, resolveExpired, type HitEffect, type PlaySnapshot } from '../engine/play';
import { accuracyOf, isFever, rankFor, type ScoreState } from '../engine/scoring';
import type { Difficulty, Judgment, Note } from '../engine/types';
import { copy, judgmentLabel } from '../i18n/fr';
import type { TrackRecord } from '../model/track';
import { hapticJudgment } from './haptics';
import { ThemeBackground } from './ThemeBackground';

const APPROACH_MS = 1650;
const TILE_H = 104;

export interface GameResult {
  score: ScoreState;
  accuracy: number;
  rank: ReturnType<typeof rankFor>;
}

export function GameView({
  track,
  difficulty,
  onExit,
  onComplete,
}: {
  track: TrackRecord;
  difficulty: Difficulty;
  onExit: () => void;
  onComplete: (result: GameResult) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const theme = getWallpaper(track.wallpaperId);
  const rawSource = audioSourceFor(track);
  const rawUri = sourceUri(rawSource);
  const staleUri = rawUri?.startsWith('blob:') ?? false;
  const storedUri = rawUri?.startsWith('idb://') ?? false;
  const [source, setSource] = useState<PlaybackSource | undefined>(!staleUri && !storedUri ? rawSource : undefined);
  const [sourceError, setSourceError] = useState<string | null>(staleUri ? copy.staleAudio : null);
  const player = useAudioPlayer(source, { updateInterval: 40 });
  const notesRef = useRef(track.beatmaps[difficulty].notes);

  const clock = useSharedValue(0);
  const energy = useSharedValue(0.12);
  const shake = useSharedValue(0);
  const flash = useSharedValue(0);
  const comboScale = useSharedValue(1);
  const positionRef = useRef(0);
  const anchor = useRef({ ms: 0, at: 0, playing: false });
  const playRef = useRef<PlaySnapshot>(emptyPlay());
  const phaseRef = useRef<'ready' | 'countdown' | 'playing' | 'paused' | 'done'>('ready');
  const finished = useRef(false);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const onCompleteRef = useRef(onComplete);
  const durationRef = useRef(track.durationMs);
  const absorbRef = useRef<(next: PlaySnapshot, effects: HitEffect[]) => void>(() => undefined);
  onCompleteRef.current = onComplete;
  durationRef.current = track.durationMs;

  const [phase, setPhase] = useState(phaseRef.current);
  const [play, setPlay] = useState(playRef.current);
  const [count, setCount] = useState(3);
  const [now, setNow] = useState(0);
  const [floats, setFloats] = useState<Array<{ id: number; judgment: Judgment }>>([]);
  const [sparks, setSparks] = useState<Array<{ id: number; lane: number }>>([]);
  const [pressed, setPressed] = useState([false, false, false, false]);
  const [board, setBoard] = useState({ width: windowWidth, height: 640 });
  const floatId = useRef(1);

  const laneGap = 8;
  const side = 14;
  const laneWidth = (board.width - side * 2 - laneGap * 3) / 4;
  const hitLine = Math.max(220, board.height * 0.8);
  const pxPerMs = (hitLine + TILE_H) / APPROACH_MS;

  const setPhaseBoth = (next: typeof phaseRef.current) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const finish = useCallback(() => {
    if (finished.current || phaseRef.current !== 'playing') return;
    finished.current = true;
    setPhaseBoth('done');
    try {
      player.pause();
    } catch {
      // Le lecteur peut déjà être libéré.
    }
    const resolved = resolveExpired(playRef.current, notesRef.current, durationRef.current + 20000);
    playRef.current = resolved.state;
    setPlay(resolved.state);
    const accuracy = accuracyOf(resolved.state.score);
    onCompleteRef.current({ score: resolved.state.score, accuracy, rank: rankFor(accuracy) });
  }, [player]);
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    const next = audioSourceFor(track);
    const nextUri = sourceUri(next);
    if (nextUri?.startsWith('blob:')) {
      setSourceError(copy.staleAudio);
      return;
    }
    if (!nextUri?.startsWith('idb://')) return;
    let revoke: string | undefined;
    let cancel = false;
    materializeSource(next)
      .then((resolved) => {
        if (cancel) {
          if (typeof resolved === 'object' && resolved.uri.startsWith('blob:')) URL.revokeObjectURL(resolved.uri);
          return;
        }
        if (typeof resolved === 'object' && resolved.uri.startsWith('blob:')) revoke = resolved.uri;
        setSource(resolved);
      })
      .catch(() => {
        if (!cancel) setSourceError(copy.loadError);
      });
    return () => {
      cancel = true;
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [track.assetId, track.audioUri, track.origin]);

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' }).catch(() => undefined);
    player.loop = false;
    const subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) finishRef.current();
    });
    return () => {
      subscription.remove();
      try {
        player.pause();
      } catch {
        // déjà arrêté
      }
    };
  }, [player]);

  useEffect(() => () => clearTimers(), []);

  useEffect(() => {
    let frame = 0;
    let lastUi = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      let native = anchor.current.ms;
      let playingFlag = false;
      let loaded = false;
      try {
        native = player.currentTime * 1000;
        playingFlag = player.playing;
        loaded = player.isLoaded;
      } catch {
        native = anchor.current.ms;
      }
      const playing = playingFlag && phaseRef.current === 'playing';
      const previous = anchor.current;
      if (Math.abs(native - previous.ms) > 0.4 || playing !== previous.playing) {
        anchor.current = { ms: native, at: performance.now(), playing };
      }
      const ms = anchor.current.playing
        ? anchor.current.ms + (performance.now() - anchor.current.at)
        : anchor.current.ms;
      positionRef.current = ms;
      clock.value = ms;
      if (phaseRef.current !== 'playing') return;
      const resolved = resolveExpired(playRef.current, notesRef.current, ms);
      if (resolved.effects.length > 0) absorbRef.current(resolved.state, resolved.effects);
      const stamp = performance.now();
      if (stamp - lastUi > 80) {
        lastUi = stamp;
        setNow(ms);
      }
      const last = notesRef.current[notesRef.current.length - 1];
      const end = Math.max(durationRef.current, last ? last.timeMs + last.durationMs + 900 : 0);
      if (loaded && ms >= end - 30) finishRef.current();
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [clock, player]);

  const absorb = (next: PlaySnapshot, effects: HitEffect[]) => {
    const previousCombo = playRef.current.score.combo;
    playRef.current = next;
    setPlay(next);
    if (next.score.combo !== previousCombo) {
      comboScale.value = withSequence(withSpring(1.38, { damping: 7, stiffness: 240 }), withSpring(1));
    }
    const missed = effects.some((effect) => effect.type === 'miss');
    const hit = effects.find((effect) => effect.type === 'hit');
    if (missed) {
      shake.value = withSequence(
        withTiming(-8, { duration: 36 }),
        withTiming(8, { duration: 36 }),
        withTiming(-4, { duration: 36 }),
        withTiming(0, { duration: 36 }),
      );
      flash.value = withSequence(withTiming(0.55, { duration: 40 }), withTiming(0, { duration: 260 }));
      void hapticJudgment('rate');
    }
    if (hit && hit.type === 'hit') {
      energy.value = withSequence(
        withTiming(hit.judgment === 'parfait' ? 1 : 0.62, { duration: 70 }),
        withTiming(next.score.combo >= 20 ? 0.4 : 0.14, { duration: 520 }),
      );
      void hapticJudgment(hit.judgment);
      const id = floatId.current++;
      setFloats((current) => [...current.slice(-3), { id, judgment: hit.judgment }]);
      setSparks((current) => [...current.slice(-5), { id, lane: hit.lane }]);
      setTimeout(() => {
        setFloats((current) => current.filter((item) => item.id !== id));
        setSparks((current) => current.filter((item) => item.id !== id));
      }, 720);
    } else if (missed) {
      const id = floatId.current++;
      setFloats((current) => [...current.slice(-3), { id, judgment: 'rate' }]);
      setTimeout(() => setFloats((current) => current.filter((item) => item.id !== id)), 720);
    }
  };
  absorbRef.current = absorb;

  const begin = async () => {
    if (phaseRef.current !== 'countdown') return;
    await player.seekTo(0);
    anchor.current = { ms: 0, at: performance.now(), playing: true };
    positionRef.current = 0;
    clock.value = 0;
    player.play();
    setPhaseBoth('playing');
  };

  const launch = () => {
    if (!source || sourceError) return;
    clearTimers();
    finished.current = false;
    playRef.current = emptyPlay();
    setPlay(playRef.current);
    setFloats([]);
    setSparks([]);
    setNow(0);
    positionRef.current = 0;
    clock.value = 0;
    anchor.current = { ms: 0, at: performance.now(), playing: false };
    void player.seekTo(0);
    player.play();
    player.pause();
    setCount(3);
    setPhaseBoth('countdown');
    for (const step of [2, 1]) {
      timers.current.push(setTimeout(() => setCount(step), (3 - step) * 680));
    }
    timers.current.push(
      setTimeout(() => {
        void begin();
      }, 2040),
    );
  };

  const pause = () => {
    if (phaseRef.current !== 'playing') return;
    player.pause();
    setPhaseBoth('paused');
  };

  const resume = () => {
    if (phaseRef.current !== 'paused') return;
    player.play();
    setPhaseBoth('playing');
  };

  const onLaneDown = (lane: number) => {
    setPressed((current) => current.map((value, index) => (index === lane ? true : value)));
    if (phaseRef.current !== 'playing') return;
    const result = pressLane(playRef.current, notesRef.current, lane, positionRef.current);
    if (result.state !== playRef.current || result.effects.length) absorb(result.state, result.effects);
  };

  const onLaneUp = (lane: number) => {
    setPressed((current) => current.map((value, index) => (index === lane ? false : value)));
    if (phaseRef.current !== 'playing') return;
    const result = releaseLane(playRef.current, notesRef.current, lane, positionRef.current);
    if (result.effects.length) absorb(result.state, result.effects);
  };

  const visible = notesRef.current.filter((note) => {
    if (play.judged[note.id]) return false;
    const end = note.timeMs + note.durationMs;
    return end > now - 280 && note.timeMs < now + APPROACH_MS + 120;
  });

  const boardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value }],
  }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
  const comboStyle = useAnimatedStyle(() => ({ transform: [{ scale: comboScale.value }] }));
  const fever = isFever(play.score.combo);

  return (
    <View style={styles.root}>
      <ThemeBackground wallpaperId={track.wallpaperId} energy={energy} />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={phase === 'playing' ? pause : onExit} style={styles.iconButton} hitSlop={10}>
          <Text style={styles.iconText}>{phase === 'playing' ? 'II' : '‹'}</Text>
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {track.title}
          </Text>
          {fever ? <Text style={[styles.fever, { color: theme.hit }]}>{copy.fever}</Text> : null}
        </View>
        <Animated.View style={[styles.comboBox, comboStyle]}>
          <Text style={styles.comboValue}>{play.score.combo}</Text>
          <Text style={styles.comboLabel}>{copy.combo}</Text>
        </Animated.View>
      </View>

      <Animated.View
        style={[styles.board, boardStyle]}
        onLayout={(event) => {
          const { width: nextWidth, height } = event.nativeEvent.layout;
          setBoard((current) =>
            current.width === nextWidth && current.height === height ? current : { width: nextWidth, height },
          );
        }}
      >
        <View style={[styles.lanes, { paddingHorizontal: side, gap: laneGap }]}>
          {Array.from({ length: 4 }, (_, lane) => (
            <View key={lane} style={[styles.lane, pressed[lane] && { backgroundColor: 'rgba(255,255,255,0.05)' }]} />
          ))}
        </View>
        {visible.map((note) => (
          <Tile
            key={note.id}
            note={note}
            clock={clock}
            hitLine={hitLine}
            pxPerMs={pxPerMs}
            left={side + note.lane * (laneWidth + laneGap)}
            width={laneWidth}
            colors={theme.tile}
            glow={theme.tileGlow}
          />
        ))}
        <HitLine y={hitLine} color={theme.hit} bpm={track.bpm} clock={clock} width={board.width} />
        {sparks.map((spark) => (
          <Spark
            key={spark.id}
            x={side + spark.lane * (laneWidth + laneGap) + laneWidth / 2}
            y={hitLine}
            color={theme.hit}
          />
        ))}
        <View style={[styles.judgeLayer, { top: hitLine - 92 }]} pointerEvents="none">
          {floats.map((item) => (
            <JudgmentFloat key={item.id} judgment={item.judgment} />
          ))}
        </View>
        <Animated.View pointerEvents="none" style={[styles.flash, { backgroundColor: '#ff4d6a' }, flashStyle]} />
        <View style={styles.touch} pointerEvents="box-none">
          {Array.from({ length: 4 }, (_, lane) => (
            <Pressable
              key={lane}
              style={styles.touchLane}
              onPressIn={() => onLaneDown(lane)}
              onPressOut={() => onLaneUp(lane)}
            />
          ))}
        </View>
      </Animated.View>

      {sourceError || phase === 'ready' || phase === 'countdown' ? (
        <View style={styles.overlay}>
          <View style={styles.overlayCard}>
            {sourceError ? (
              <>
                <Text style={styles.readySmall}>{sourceError}</Text>
                <Pressable onPress={onExit} style={[styles.launch, { backgroundColor: theme.hit }]}>
                  <Text style={styles.launchText}>{copy.quit}</Text>
                </Pressable>
              </>
            ) : phase === 'ready' ? (
              <>
                <Text style={styles.ready}>{source ? copy.ready : copy.preparing}</Text>
                <Pressable
                  onPress={launch}
                  disabled={!source}
                  style={[styles.launch, { backgroundColor: theme.hit, opacity: source ? 1 : 0.45 }]}
                >
                  <Text style={styles.launchText}>{copy.launch}</Text>
                </Pressable>
                <Pressable onPress={onExit} style={styles.ghost}>
                  <Text style={styles.ghostText}>{copy.quit}</Text>
                </Pressable>
              </>
            ) : (
              <CountGlyph value={count} color={theme.hit} />
            )}
          </View>
        </View>
      ) : null}

      {phase === 'paused' ? (
        <View style={styles.overlay}>
          <View style={styles.overlayCard}>
            <Text style={styles.ready}>{copy.pause}</Text>
            <Pressable onPress={resume} style={[styles.launch, { backgroundColor: theme.hit }]}>
              <Text style={styles.launchText}>{copy.resume}</Text>
            </Pressable>
            <Pressable onPress={launch} style={styles.ghost}>
              <Text style={styles.ghostText}>{copy.restart}</Text>
            </Pressable>
            <Pressable onPress={onExit} style={styles.ghost}>
              <Text style={styles.ghostText}>{copy.quit}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Tile({
  note,
  clock,
  hitLine,
  pxPerMs,
  left,
  width,
  colors,
  glow,
}: {
  note: Note;
  clock: SharedValue<number>;
  hitLine: number;
  pxPerMs: number;
  left: number;
  width: number;
  colors: [string, string];
  glow: string;
}) {
  const style = useAnimatedStyle(() => {
    const travel = (note.timeMs - clock.value) * pxPerMs;
    const height = Math.max(TILE_H, note.durationMs * pxPerMs);
    return {
      height,
      transform: [{ translateY: hitLine - travel - height }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.tile, { left, width, shadowColor: glow }, style]}>
      <View style={[styles.tileFill, { backgroundColor: colors[1] }]}>
        <View style={[styles.tileSheen, { backgroundColor: colors[0] }]} />
        {note.durationMs > 0 ? <Text style={styles.hold}>{copy.hold}</Text> : null}
      </View>
    </Animated.View>
  );
}

function HitLine({
  y,
  color,
  bpm,
  clock,
  width,
}: {
  y: number;
  color: string;
  bpm: number;
  clock: SharedValue<number>;
  width: number;
}) {
  const style = useAnimatedStyle(() => {
    const beat = 60000 / Math.max(60, bpm);
    const phase = (clock.value % beat) / beat;
    const pulse = Math.max(0, 1 - phase * 4);
    return { opacity: 0.72 + pulse * 0.28, transform: [{ scaleY: 1 + pulse * 0.8 }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.hitLine, { top: y, width: width - 20, backgroundColor: color }, style]} />
  );
}

function JudgmentFloat({ judgment }: { judgment: Judgment }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, { duration: 680, easing: Easing.out(Easing.cubic) });
  }, [progress]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateY: -12 - progress.value * 46 }, { scale: 1 + progress.value * 0.08 }],
  }));
  const color = judgment === 'rate' ? '#ffb4c0' : judgment === 'bien' ? '#d8fff6' : '#ffffff';
  return <Animated.Text style={[styles.judgment, { color }, style]}>{judgmentLabel[judgment]}</Animated.Text>;
}

function Spark({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <View pointerEvents="none" style={[styles.sparkOrigin, { left: x - 40, top: y - 18 }]}>
      {Array.from({ length: 6 }, (_, index) => (
        <SparkBit key={index} index={index} color={color} />
      ))}
    </View>
  );
}

function SparkBit({ index, color }: { index: number; color: string }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, { duration: 460 });
  }, [progress]);
  const angle = (Math.PI * 2 * index) / 6;
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [
      { translateX: Math.cos(angle) * 28 * progress.value },
      { translateY: Math.sin(angle) * 16 * progress.value },
    ],
  }));
  return <Animated.View style={[styles.spark, { backgroundColor: color }, style]} />;
}

function CountGlyph({ value, color }: { value: number; color: string }) {
  const scale = useSharedValue(0.7);
  const opacity = useSharedValue(0);
  useEffect(() => {
    scale.value = 0.7;
    opacity.value = 1;
    scale.value = withTiming(1.12, { duration: 560, easing: Easing.out(Easing.cubic) });
    opacity.value = withTiming(0.15, { duration: 640 });
  }, [opacity, scale, value]);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));
  return <Animated.Text style={[styles.count, { color }, style]}>{value}</Animated.Text>;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#07060f',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
    zIndex: 5,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  iconText: {
    color: '#fff',
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 15,
  },
  fever: {
    fontFamily: 'Syne_700Bold',
    fontSize: 12,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  comboBox: {
    minWidth: 64,
    alignItems: 'flex-end',
  },
  comboValue: {
    color: '#fff',
    fontFamily: 'Syne_800ExtraBold',
    fontSize: 28,
    lineHeight: 30,
  },
  comboLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  board: {
    flex: 1,
    marginTop: 8,
    overflow: 'hidden',
  },
  lanes: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
  },
  lane: {
    flex: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(0,0,0,0.16)',
  },
  tile: {
    position: 'absolute',
    top: 0,
    borderRadius: 18,
    shadowOpacity: 0.85,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  tileFill: {
    flex: 1,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  tileSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 18,
    opacity: 0.9,
  },
  hold: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    color: 'rgba(20,10,30,0.72)',
    fontFamily: 'Outfit_700Bold',
    fontSize: 11,
    letterSpacing: 1.2,
  },
  hitLine: {
    position: 'absolute',
    left: 10,
    height: 4,
    borderRadius: 4,
    shadowColor: '#fff',
    shadowOpacity: 0.8,
    shadowRadius: 12,
  },
  judgeLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  judgment: {
    fontFamily: 'Syne_800ExtraBold',
    fontSize: 28,
    letterSpacing: 1.5,
  },
  flash: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  touch: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
  },
  touchLane: {
    flex: 1,
  },
  sparkOrigin: {
    position: 'absolute',
    width: 80,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spark: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(5, 4, 12, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 6,
  },
  overlayCard: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: 14,
    paddingVertical: 28,
    paddingHorizontal: 22,
    borderRadius: 28,
    backgroundColor: '#120e1c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  ready: {
    color: '#fff',
    fontFamily: 'Syne_800ExtraBold',
    fontSize: 42,
    textAlign: 'center',
  },
  readySmall: {
    color: '#fff',
    fontFamily: 'Outfit_500Medium',
    fontSize: 18,
    textAlign: 'center',
    lineHeight: 26,
  },
  launch: {
    paddingHorizontal: 36,
    paddingVertical: 14,
    borderRadius: 999,
  },
  launchText: {
    color: '#1a1020',
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
  },
  ghost: {
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  ghostText: {
    color: '#fff',
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 16,
  },
  count: {
    fontFamily: 'Syne_800ExtraBold',
    fontSize: 120,
  },
});
