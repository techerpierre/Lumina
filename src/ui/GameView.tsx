import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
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
import {
  emptyPlay,
  failTap,
  nextPending,
  pressLane,
  releaseLane,
  step,
  type HitEffect,
  type PlaySnapshot,
} from '../engine/play';
import { crownBanner, emptyTier, enterNextLoop, formatSpeed, revealStars, starsForProgress, type RunTier, type TierCount } from '../engine/progress';
import { accuracyOf, isFever, rankFor, type ScoreState } from '../engine/scoring';
import {
  APPROACH_MS,
  HOLD_MIN_MS,
  TAP_RATIO,
  pointerOnTile,
  tileHeightPx,
  tileTopPx,
} from '../engine/stage';
import type { Difficulty, Judgment, Note, Rank } from '../engine/types';
import { copy, judgmentLabel } from '../i18n/fr';
import type { TrackRecord } from '../model/track';
import { formatScore } from './format';
import { hapticJudgment } from './haptics';
import { ThemeBackground } from './ThemeBackground';

export interface GameResult {
  score: ScoreState;
  accuracy: number;
  rank: Rank;
  stars: TierCount;
  crowns: TierCount;
  speed: number;
}

const KEY_LANES: Record<string, number> = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 };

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
  const holdRatio = useSharedValue(0);
  const holdNote = useSharedValue('');
  const positionRef = useRef(0);
  const anchor = useRef({ ms: 0, at: 0, playing: false });
  const playRef = useRef<PlaySnapshot>(emptyPlay());
  const tierRef = useRef<RunTier>(emptyTier());
  const phaseRef = useRef<'ready' | 'countdown' | 'playing' | 'paused' | 'over'>('ready');
  const finished = useRef(false);
  const loopLock = useRef(false);
  const loopAt = useRef(0);
  const leadInRef = useRef<number | null>(null);
  const leadingRef = useRef(false);
  const leadEndsAt = useRef(0);
  const leadLeft = useRef(0);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const onCompleteRef = useRef(onComplete);
  const durationRef = useRef(track.durationMs);
  const boardHeightRef = useRef(640);
  onCompleteRef.current = onComplete;
  durationRef.current = track.durationMs;

  const [phase, setPhase] = useState(phaseRef.current);
  const [play, setPlay] = useState(playRef.current);
  const [tier, setTier] = useState(tierRef.current);
  const [count, setCount] = useState(3);
  const [now, setNow] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);
  const [missed, setMissed] = useState<{ lane: number; noteId?: string } | null>(null);
  const [floats, setFloats] = useState<Array<{ id: number; judgment: Exclude<Judgment, 'rate'>; combo: number }>>([]);
  const [sparks, setSparks] = useState<Array<{ id: number; lane: number; y: number }>>([]);
  const [pressed, setPressed] = useState([false, false, false, false]);
  const [board, setBoard] = useState({ width: windowWidth, height: 640 });
  const floatId = useRef(1);
  boardHeightRef.current = board.height;

  const laneGap = 8;
  const side = 14;
  const laneWidth = (board.width - side * 2 - laneGap * 3) / 4;

  const setPhaseBoth = (next: typeof phaseRef.current) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const showBanner = (text: string) => {
    setBanner(text);
    const timer = setTimeout(() => setBanner((current) => (current === text ? null : current)), 1400);
    timers.current.push(timer);
  };

  const applyRate = (speed: number) => {
    try {
      player.shouldCorrectPitch = false;
      player.playbackRate = speed;
      player.setPlaybackRate(speed, 'high');
    } catch {
      // Le lecteur peut refuser le débit avant le chargement.
    }
  };

  const publish = (next: PlaySnapshot) => {
    playRef.current = next;
    holdRatio.value = next.hold?.awarded ?? 0;
    holdNote.value = next.hold?.noteId ?? '';
    setPlay(next);
  };

  const lose = (effects: HitEffect[]) => {
    if (finished.current) return;
    finished.current = true;
    setPhaseBoth('over');
    const miss = effects.find((effect) => effect.type === 'miss');
    if (miss && miss.type === 'miss') setMissed({ lane: miss.lane, noteId: miss.noteId });
    flash.value = withSequence(withTiming(0.72, { duration: 80 }), withTiming(0.28, { duration: 420 }));
    shake.value = withSequence(withTiming(-10, { duration: 40 }), withTiming(8, { duration: 40 }), withTiming(0, { duration: 80 }));
    try {
      player.pause();
    } catch {
      // Le lecteur peut déjà être libéré.
    }
    const timer = setTimeout(() => {
      const accuracy = accuracyOf(playRef.current.score);
      onCompleteRef.current({
        score: playRef.current.score,
        accuracy,
        rank: rankFor(accuracy),
        stars: tierRef.current.stars,
        crowns: tierRef.current.crowns,
        speed: tierRef.current.speed,
      });
    }, 520);
    timers.current.push(timer);
  };

  const absorb = (next: PlaySnapshot, effects: HitEffect[]) => {
    const previousCombo = playRef.current.score.combo;
    publish(next);
    if (next.score.combo !== previousCombo) {
      comboScale.value = withSequence(withSpring(1.38, { damping: 7, stiffness: 240 }), withSpring(1));
    }
    const missedHit = effects.some((effect) => effect.type === 'miss');
    const hit = effects.find((effect) => effect.type === 'hit');
    if (missedHit) {
      shake.value = withSequence(withTiming(-8, { duration: 36 }), withTiming(8, { duration: 36 }), withTiming(0, { duration: 50 }));
      void hapticJudgment('rate');
    }
    if (hit && hit.type === 'hit') {
      energy.value = withSequence(
        withTiming(hit.judgment === 'parfait' ? 1 : hit.judgment === 'super' ? 0.72 : 0.45, { duration: 70 }),
        withTiming(next.score.combo >= 20 ? 0.4 : 0.14, { duration: 520 }),
      );
      void hapticJudgment(hit.judgment);
      const id = floatId.current++;
      const note = notesRef.current.find((item) => item.lane === hit.lane && !playRef.current.judged[item.id]);
      const y = note ? tileTopPx(positionRef.current, note, boardHeightRef.current) + 36 : boardHeightRef.current * 0.72;
      setFloats((current) => [...current.slice(-3), { id, judgment: hit.judgment, combo: hit.combo }]);
      setSparks((current) => [...current.slice(-5), { id, lane: hit.lane, y }]);
      setTimeout(() => {
        setFloats((current) => current.filter((item) => item.id !== id));
        setSparks((current) => current.filter((item) => item.id !== id));
      }, 760);
    }
    if (next.over) lose(effects);
  };
  const absorbRef = useRef(absorb);
  absorbRef.current = absorb;
  const loseRef = useRef(lose);
  loseRef.current = lose;

  const beginLoop = () => {
    if (loopLock.current || phaseRef.current !== 'playing' || playRef.current.over) return;
    if (performance.now() - loopAt.current < 700) return;
    loopAt.current = performance.now();
    loopLock.current = true;
    const next = enterNextLoop(tierRef.current);
    tierRef.current = next.tier;
    setTier(next.tier);
    const bannerText = next.tier.loop === 1 ? `Étoile 3 · ${next.banner}` : next.banner || crownBanner(next.tier.crowns, next.tier.speed);
    showBanner(bannerText);
    const cleared: PlaySnapshot = { ...playRef.current, judged: {}, hold: null };
    publish(cleared);
    applyRate(next.tier.speed);
    void Promise.resolve(player.seekTo(0))
      .then(() => {
        anchor.current = { ms: 0, at: performance.now(), playing: true };
        positionRef.current = 0;
        clock.value = 0;
        player.play();
      })
      .catch(() => undefined)
      .finally(() => {
        let tries = 0;
        const unlock = () => {
          tries += 1;
          let time = 0;
          try {
            time = player.currentTime * 1000;
          } catch {
            time = 0;
          }
          if (time < 500 || phaseRef.current !== 'playing' || tries > 120) loopLock.current = false;
          else requestAnimationFrame(unlock);
        };
        requestAnimationFrame(unlock);
      });
  };
  const beginLoopRef = useRef(beginLoop);
  beginLoopRef.current = beginLoop;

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
    applyRate(1);
    const subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) beginLoopRef.current();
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

  useEffect(() => {
    const first = notesRef.current[0]?.timeMs ?? APPROACH_MS;
    const lead = Math.max(0, APPROACH_MS + 280 - first);
    leadInRef.current = lead;
    clock.value = -lead;
    positionRef.current = -lead;
    setNow(-lead);
  }, [clock]);

  useEffect(() => () => clearTimers(), []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const previousAction = document.body.style.touchAction;
    const previousOverflow = document.body.style.overflow;
    document.body.style.touchAction = 'none';
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.touchAction = previousAction;
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    let lastUi = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      let native = anchor.current.ms;
      let playingFlag = false;
      let mediaDuration = durationRef.current;
      try {
        native = player.currentTime * 1000;
        playingFlag = player.playing;
        if (player.duration > 0) mediaDuration = player.duration * 1000;
      } catch {
        native = anchor.current.ms;
      }
      if (leadingRef.current && phaseRef.current === 'playing') {
        const leadMs = performance.now() - leadEndsAt.current;
        if (leadMs < 0) {
          positionRef.current = leadMs;
          clock.value = leadMs;
          const resolved = step(playRef.current, notesRef.current, leadMs);
          if (resolved.state !== playRef.current || resolved.effects.length > 0) absorbRef.current(resolved.state, resolved.effects);
          const stamp = performance.now();
          if (stamp - lastUi > 70) {
            lastUi = stamp;
            setNow(leadMs);
          }
          return;
        }
        leadingRef.current = false;
        try {
          player.play();
        } catch {
          // La lecture reprend sur l'horloge audio.
        }
        anchor.current = { ms: 0, at: performance.now(), playing: true };
      }
      const playing = playingFlag && phaseRef.current === 'playing';
      const previous = anchor.current;
      if (Math.abs(native - previous.ms) > 0.4 || playing !== previous.playing) {
        anchor.current = { ms: native, at: performance.now(), playing };
      }
      const speed = tierRef.current.speed;
      const ms = anchor.current.playing ? anchor.current.ms + (performance.now() - anchor.current.at) * speed : anchor.current.ms;
      positionRef.current = ms;
      clock.value = ms;
      if (phaseRef.current !== 'playing' || playRef.current.over) return;
      const revealed = revealStars(tierRef.current, Math.min(ms, mediaDuration), mediaDuration);
      if (revealed.banner) {
        tierRef.current = revealed.tier;
        setTier(revealed.tier);
        showBanner(revealed.banner);
      }
      const resolved = step(playRef.current, notesRef.current, ms);
      if (resolved.state !== playRef.current || resolved.effects.length > 0) {
        const onlyTick = resolved.effects.length > 0 && resolved.effects.every((effect) => effect.type === 'hold-tick');
        if (onlyTick) {
          playRef.current = resolved.state;
          holdRatio.value = resolved.state.hold?.awarded ?? 0;
        } else absorbRef.current(resolved.state, resolved.effects);
      }
      const stamp = performance.now();
      if (stamp - lastUi > 70) {
        lastUi = stamp;
        setNow(ms);
        if (playRef.current.hold) setPlay(playRef.current);
      }
      if (!loopLock.current && native >= mediaDuration - 60) beginLoopRef.current();
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [clock, holdRatio, holdNote, player]);

  const onLaneDown = (lane: number, y: number) => {
    setPressed((current) => current.map((value, index) => (index === lane ? true : value)));
    if (phaseRef.current !== 'playing' || playRef.current.over) return;
    const note = nextPending(notesRef.current, playRef.current.judged);
    const held = playRef.current.hold?.lane === lane;
    const inside =
      held || (note ? pointerOnTile(note, positionRef.current, lane, y, boardHeightRef.current) : false);
    const result = inside
      ? pressLane(playRef.current, notesRef.current, lane, positionRef.current)
      : failTap(playRef.current, notesRef.current, lane);
    if (result.state !== playRef.current || result.effects.length) absorb(result.state, result.effects);
  };
  const onLaneUp = (lane: number) => {
    setPressed((current) => current.map((value, index) => (index === lane ? false : value)));
    if (phaseRef.current !== 'playing' || playRef.current.over || finished.current) return;
    const result = releaseLane(playRef.current, notesRef.current, lane, positionRef.current);
    if (result.state !== playRef.current || result.effects.length) absorb(result.state, result.effects);
  };
  const downRef = useRef(onLaneDown);
  const upRef = useRef(onLaneUp);
  downRef.current = onLaneDown;
  upRef.current = onLaneUp;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const down = (event: KeyboardEvent) => {
      const lane = KEY_LANES[event.code];
      if (lane == null || event.repeat) return;
      event.preventDefault();
      const note = nextPending(notesRef.current, playRef.current.judged);
      const y =
        note && note.lane === lane
          ? tileTopPx(positionRef.current, note, boardHeightRef.current) + tileHeightPx(note.durationMs, boardHeightRef.current) / 2
          : -100;
      downRef.current(lane, y);
    };
    const up = (event: KeyboardEvent) => {
      const lane = KEY_LANES[event.code];
      if (lane == null) return;
      event.preventDefault();
      upRef.current(lane);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const leadInMs = () => {
    if (leadInRef.current == null) {
      const first = notesRef.current[0]?.timeMs ?? APPROACH_MS;
      leadInRef.current = Math.max(0, APPROACH_MS + 280 - first);
    }
    return leadInRef.current;
  };

  const begin = async () => {
    if (phaseRef.current !== 'countdown') return;
    const lead = leadInMs();
    setPhaseBoth('playing');
    applyRate(tierRef.current.speed);
    if (lead > 0) {
      leadEndsAt.current = performance.now() + lead + 4000;
      leadingRef.current = true;
      clock.value = -lead;
      positionRef.current = -lead;
    }
    try {
      await player.seekTo(0);
      player.pause();
    } catch {
      // Le morceau démarre quand même.
    }
    if (lead > 0) {
      leadingRef.current = true;
      leadEndsAt.current = performance.now() + lead;
      clock.value = -lead;
      positionRef.current = -lead;
      return;
    }
    leadingRef.current = false;
    anchor.current = { ms: 0, at: performance.now(), playing: true };
    positionRef.current = 0;
    clock.value = 0;
    player.play();
  };

  const launch = () => {
    if (!source || sourceError) return;
    clearTimers();
    finished.current = false;
    loopLock.current = false;
    leadingRef.current = false;
    leadInRef.current = null;
    playRef.current = emptyPlay();
    tierRef.current = emptyTier();
    publish(playRef.current);
    setTier(tierRef.current);
    setMissed(null);
    setBanner(null);
    setFloats([]);
    setSparks([]);
    setNow(0);
    positionRef.current = 0;
    clock.value = 0;
    anchor.current = { ms: 0, at: performance.now(), playing: false };
    applyRate(1);
    void player.seekTo(0);
    player.play();
    player.pause();
    setCount(3);
    setPhaseBoth('countdown');
    for (const value of [2, 1]) {
      timers.current.push(setTimeout(() => setCount(value), (3 - value) * 680));
    }
    timers.current.push(setTimeout(() => void begin(), 2040));
  };

  const pause = () => {
    if (phaseRef.current !== 'playing') return;
    if (leadingRef.current) leadLeft.current = Math.max(0, leadEndsAt.current - performance.now());
    else {
      try {
        player.pause();
      } catch {
        // déjà en pause
      }
    }
    setPhaseBoth('paused');
  };

  const resume = () => {
    if (phaseRef.current !== 'paused') return;
    setPhaseBoth('playing');
    if (leadingRef.current) leadEndsAt.current = performance.now() + leadLeft.current;
    else player.play();
  };

  const visible = notesRef.current.filter((note) => {
    if (play.judged[note.id] && missed?.noteId !== note.id) return false;
    const top = tileTopPx(now, note, board.height);
    const height = tileHeightPx(note.durationMs, board.height);
    return top < board.height + 30 && top + height > -30;
  });
  const progress = durationRef.current > 0 ? Math.min(1, Math.max(0, now / durationRef.current)) : 0;
  const shownStars = Math.max(tier.stars, tier.loop > 0 ? 3 : starsForProgress(progress));

  const boardStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
  const comboStyle = useAnimatedStyle(() => ({ transform: [{ scale: comboScale.value }] }));
  const fever = isFever(play.score);

  return (
    <View style={[styles.root, { touchAction: 'none', userSelect: 'none' } as object]}>
      <ThemeBackground wallpaperId={track.wallpaperId} energy={energy} />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={phase === 'playing' ? pause : onExit} style={styles.iconButton} hitSlop={10}>
          <Text style={styles.iconText}>{phase === 'playing' ? 'II' : '‹'}</Text>
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.score}>{formatScore(play.score.score)}</Text>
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
      <View style={styles.progressWrap}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: theme.hit }]} />
          {[1, 2, 3].map((star) => (
            <Text key={star} style={[styles.star, { left: `${(star / 3) * 100}%` }, shownStars >= star && styles.starOn]}>
              {shownStars >= star ? '★' : '☆'}
            </Text>
          ))}
        </View>
        <Text style={styles.progressMeta}>
          {tier.crowns > 0 ? `${'♛'.repeat(tier.crowns)}  ` : ''}
          x{formatSpeed(tier.speed)}
        </Text>
      </View>

      <Animated.View
        style={[styles.board, boardStyle]}
        onLayout={(event) => {
          const { width: nextWidth, height } = event.nativeEvent.layout;
          setBoard((current) => (current.width === nextWidth && current.height === height ? current : { width: nextWidth, height }));
        }}
      >
        <View style={[styles.lanes, { paddingHorizontal: side, gap: laneGap }]}>
          {Array.from({ length: 4 }, (_, lane) => (
            <View
              key={lane}
              style={[
                styles.lane,
                pressed[lane] && styles.lanePressed,
                missed?.lane === lane && styles.laneMiss,
              ]}
            />
          ))}
        </View>
        {visible.map((note) => (
          <Tile
            key={note.id}
            note={note}
            clock={clock}
            boardHeight={board.height}
            left={side + note.lane * (laneWidth + laneGap)}
            width={laneWidth}
            colors={theme.tile}
            glow={missed?.noteId === note.id ? '#ff4d6a' : theme.tileGlow}
            missed={missed?.noteId === note.id}
            holdRatio={holdRatio}
            holdNote={holdNote}
          />
        ))}
        {sparks.map((spark) => (
          <Spark key={spark.id} x={side + spark.lane * (laneWidth + laneGap) + laneWidth / 2} y={spark.y} color={theme.hit} />
        ))}
        <View style={styles.judgeLayer} pointerEvents="none">
          {floats.map((item) => (
            <JudgmentFloat key={item.id} judgment={item.judgment} combo={item.combo} />
          ))}
        </View>
        {banner ? (
          <View pointerEvents="none" style={styles.bannerWrap}>
            <Text style={[styles.banner, { color: theme.accent }]}>{banner}</Text>
          </View>
        ) : null}
        <Animated.View pointerEvents="none" style={[styles.flash, { backgroundColor: '#ff4d6a' }, flashStyle]} />
        {phase === 'over' ? (
          <View pointerEvents="none" style={styles.overLabel}>
            <Text style={styles.overText}>{copy.gameOver}</Text>
          </View>
        ) : null}
        <View style={[styles.touch, { paddingHorizontal: side, gap: laneGap }]} pointerEvents="box-none">
          {Array.from({ length: 4 }, (_, lane) => (
            <View
              key={lane}
              style={styles.hitLane}
              onStartShouldSetResponder={() => phaseRef.current === 'playing' && !playRef.current.over}
              onMoveShouldSetResponder={() => false}
              onResponderTerminationRequest={() => false}
              onResponderGrant={(event) => onLaneDown(lane, event.nativeEvent.locationY)}
              onResponderRelease={() => onLaneUp(lane)}
              onResponderTerminate={() => onLaneUp(lane)}
            />
          ))}
        </View>
      </Animated.View>

      {phase === 'ready' || phase === 'countdown' || phase === 'paused' || sourceError ? (
        <View style={styles.overlay}>
          <View style={styles.card}>
            <Text style={styles.overlayTitle}>{track.title}</Text>
            {sourceError ? <Text style={styles.error}>{sourceError}</Text> : null}
            {phase === 'countdown' ? <CountGlyph value={count} color={theme.hit} /> : null}
            {phase === 'ready' ? <Text style={styles.ready}>{copy.ready}</Text> : null}
            {phase === 'paused' ? <Text style={styles.ready}>{copy.pause}</Text> : null}
            {phase !== 'countdown' && !sourceError ? (
              <Pressable onPress={phase === 'paused' ? resume : launch} style={[styles.primary, { backgroundColor: theme.hit }]}>
                <Text style={styles.primaryText}>{phase === 'paused' ? copy.resume : copy.launch}</Text>
              </Pressable>
            ) : null}
            {phase === 'paused' ? (
              <Pressable onPress={launch} style={styles.secondary}>
                <Text style={styles.secondaryText}>{copy.restart}</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={onExit} style={styles.secondary}>
              <Text style={styles.secondaryText}>{copy.quit}</Text>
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
  boardHeight,
  left,
  width,
  colors,
  glow,
  missed,
  holdRatio,
  holdNote,
}: {
  note: Note;
  clock: SharedValue<number>;
  boardHeight: number;
  left: number;
  width: number;
  colors: [string, string];
  glow: string;
  missed: boolean;
  holdRatio: SharedValue<number>;
  holdNote: SharedValue<string>;
}) {
  const style = useAnimatedStyle(() => {
    const tap = boardHeight * TAP_RATIO;
    const height = note.durationMs >= HOLD_MIN_MS ? Math.max(tap, (note.durationMs * boardHeight) / APPROACH_MS) : tap;
    const bottom = boardHeight - ((note.timeMs - clock.value) * boardHeight) / APPROACH_MS;
    return { height, transform: [{ translateY: bottom - height }] };
  });
  const fillStyle = useAnimatedStyle(() => {
    const tap = boardHeight * TAP_RATIO;
    const height = note.durationMs >= HOLD_MIN_MS ? Math.max(tap, (note.durationMs * boardHeight) / APPROACH_MS) : tap;
    return { height: holdNote.value === note.id ? Math.max(0, height * holdRatio.value) : 0 };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.tile, { left, width, shadowColor: glow }, missed && styles.tileMiss, style]}>
      <View style={[styles.tileFill, { backgroundColor: missed ? '#ff4d6a' : colors[1] }]}>
        <View style={[styles.tileSheen, { backgroundColor: missed ? '#ffd0d8' : colors[0] }]} />
        {note.durationMs >= HOLD_MIN_MS ? (
          <>
            <Animated.View style={[styles.holdFill, { backgroundColor: colors[0] }, fillStyle]} />
            <Text style={styles.holdLabel}>{copy.hold}</Text>
          </>
        ) : null}
      </View>
    </Animated.View>
  );
}

function JudgmentFloat({ judgment, combo }: { judgment: Exclude<Judgment, 'rate'>; combo: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, { duration: 720, easing: Easing.out(Easing.cubic) });
  }, [progress]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateY: -8 - progress.value * 54 }, { scale: 1 + progress.value * 0.06 }],
  }));
  const color = judgment === 'good' ? '#d8fff6' : judgment === 'super' ? '#ffe7a3' : '#ffffff';
  return (
    <Animated.View style={[styles.judgmentWrap, style]}>
      <Text style={[styles.judgment, { color }]}>{judgmentLabel[judgment]}</Text>
      {combo > 1 ? <Text style={styles.judgmentCombo}>{combo}×</Text> : null}
    </Animated.View>
  );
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
  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));
  return <Animated.Text style={[styles.count, { color }, style]}>{value}</Animated.Text>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07060f' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10, zIndex: 5 },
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
  iconText: { color: '#fff', fontFamily: 'Syne_700Bold', fontSize: 18 },
  headerCenter: { flex: 1, alignItems: 'center' },
  score: { color: '#fff', fontFamily: 'Outfit_700Bold', fontSize: 28, lineHeight: 32 },
  headerTitle: { color: 'rgba(255,255,255,0.72)', fontFamily: 'Outfit_500Medium', fontSize: 13 },
  fever: { fontFamily: 'Syne_700Bold', fontSize: 12, letterSpacing: 2, textTransform: 'uppercase' },
  comboBox: { minWidth: 64, alignItems: 'flex-end' },
  comboValue: { color: '#fff', fontFamily: 'Outfit_700Bold', fontSize: 28, lineHeight: 30 },
  comboLabel: { color: 'rgba(255,255,255,0.6)', fontFamily: 'Outfit_500Medium', fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
  progressWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, marginTop: 8 },
  progressTrack: {
    flex: 1,
    height: 14,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'visible',
    justifyContent: 'center',
  },
  progressFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 8 },
  star: { position: 'absolute', marginLeft: -7, color: 'rgba(255,255,255,0.45)', fontSize: 13 },
  starOn: { color: '#ffe08a' },
  progressMeta: { color: '#fff', fontFamily: 'Outfit_600SemiBold', fontSize: 12, minWidth: 52, textAlign: 'right' },
  board: { flex: 1, marginTop: 8, overflow: 'hidden' },
  lanes: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, flexDirection: 'row' },
  lane: { flex: 1, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.03)' },
  lanePressed: { backgroundColor: 'rgba(255,255,255,0.07)' },
  laneMiss: { backgroundColor: 'rgba(255,77,106,0.45)' },
  tile: {
    position: 'absolute',
    top: 0,
    borderRadius: 16,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  tileMiss: { shadowColor: '#ff4d6a' },
  tileFill: { flex: 1, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  tileSheen: { position: 'absolute', left: 8, right: 8, top: 8, height: 10, borderRadius: 8, opacity: 0.9 },
  holdFill: { position: 'absolute', left: 0, right: 0, bottom: 0, opacity: 0.9 },
  holdLabel: {
    position: 'absolute',
    top: 22,
    left: 0,
    right: 0,
    textAlign: 'center',
    color: '#1a1020',
    fontFamily: 'Outfit_700Bold',
    fontSize: 13,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  touch: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  hitLane: { flex: 1 },
  judgeLayer: { position: 'absolute', left: 0, right: 0, top: '42%', alignItems: 'center' },
  judgmentWrap: { alignItems: 'center' },
  judgment: { fontFamily: 'Syne_800ExtraBold', fontSize: 32, letterSpacing: 0.5 },
  judgmentCombo: { color: '#fff', fontFamily: 'Outfit_600SemiBold', fontSize: 16, marginTop: -2 },
  bannerWrap: { position: 'absolute', top: 18, left: 16, right: 16, alignItems: 'center' },
  banner: {
    backgroundColor: 'rgba(8,6,16,0.82)',
    overflow: 'hidden',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: 'Syne_700Bold',
    fontSize: 16,
  },
  flash: { ...StyleSheet.absoluteFill },
  overLabel: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  overText: { color: '#fff', fontFamily: 'Syne_800ExtraBold', fontSize: 28 },
  sparkOrigin: { position: 'absolute', width: 80, height: 36, alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute', width: 7, height: 7, borderRadius: 4 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(5,4,12,0.72)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#120e1c',
    borderRadius: 28,
    padding: 22,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
  },
  overlayTitle: { color: '#fff', fontFamily: 'Syne_700Bold', fontSize: 24, textAlign: 'center' },
  ready: { color: 'rgba(255,255,255,0.75)', fontFamily: 'Outfit_500Medium', fontSize: 16 },
  error: { color: '#ffb4c0', fontFamily: 'Outfit_500Medium', fontSize: 14, textAlign: 'center' },
  primary: { borderRadius: 16, paddingVertical: 14, paddingHorizontal: 22, alignSelf: 'stretch', alignItems: 'center' },
  primaryText: { color: '#140c16', fontFamily: 'Syne_700Bold', fontSize: 16 },
  secondary: { paddingVertical: 8 },
  secondaryText: { color: '#fff', fontFamily: 'Outfit_600SemiBold', fontSize: 15 },
  count: { fontFamily: 'Syne_800ExtraBold', fontSize: 72, lineHeight: 80 },
});
