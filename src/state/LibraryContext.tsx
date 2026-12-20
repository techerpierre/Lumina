import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { STARTERS, starterSkeleton, type StarterAssetId } from '../content/starters';
import { wallpaperForTrack } from '../content/wallpapers';
import { deleteAudio, readModuleBytes, readUriBytes } from '../audio/files';
import { analyzeSamples } from '../engine/analyze';
import { DecodeFailure, decodeAudioBytes } from '../engine/decodeAudio';
import { accuracyOf, rankFor, type ScoreState } from '../engine/scoring';
import type { AnalysisResult, Difficulty } from '../engine/types';
import { ANALYSIS_VERSION } from '../engine/types';
import { copy, decodeMessage } from '../i18n/fr';
import type { BestScore, TrackRecord } from '../model/track';
import { emptyBest, isCurrentAnalysis } from '../model/track';
import { loadTracks, persistTracks } from '../storage/library';

interface LibraryApi {
  tracks: TrackRecord[];
  booting: boolean;
  issues: Record<string, string>;
  updateTrack: (id: string, patch: Partial<TrackRecord>) => Promise<void>;
  removeTrack: (id: string) => Promise<void>;
  addTrack: (track: TrackRecord) => Promise<void>;
  recordScore: (
    id: string,
    difficulty: Difficulty,
    score: ScoreState,
    tier: { stars: number; crowns: number; speed: number },
  ) => Promise<BestScore>;
  retry: (id: string) => void;
}

const LibraryContext = createContext<LibraryApi | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [tracks, setTracks] = useState<TrackRecord[]>([]);
  const [booting, setBooting] = useState(true);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const tracksRef = useRef<TrackRecord[]>([]);
  const preparing = useRef(new Set<string>());

  const commit = useCallback(async (next: TrackRecord[]) => {
    tracksRef.current = next;
    setTracks(next);
    await persistTracks(next);
  }, []);

  const prepare = useCallback(
    async (track: TrackRecord) => {
      if (preparing.current.has(track.id)) return;
      preparing.current.add(track.id);
      setIssues((current) => {
        if (!current[track.id]) return current;
        const next = { ...current };
        delete next[track.id];
        return next;
      });
      try {
        const bytes =
          track.origin === 'builtin' && track.assetId
            ? await readModuleBytes(moduleId(track.assetId))
            : await readUriBytes(track.audioUri ?? '');
        const pcm = await decodeAudioBytes(bytes);
        const analysis = await analyzeSamples(pcm.samples, pcm.sampleRate);
        if (!tracksRef.current.some((item) => item.id === track.id)) return;
        const next = tracksRef.current.map((item) =>
          item.id === track.id ? mergeAnalysis(item, analysis) : item,
        );
        await commit(next);
      } catch (error) {
        const message = error instanceof DecodeFailure ? decodeMessage[error.code] : copy.genericError;
        setIssues((current) => ({ ...current, [track.id]: message }));
        if (tracksRef.current.some((item) => item.id === track.id)) {
          const next = tracksRef.current.map((item) =>
            item.id === track.id ? { ...item, failure: message, prepared: false } : item,
          );
          await commit(next);
        }
      } finally {
        preparing.current.delete(track.id);
      }
    },
    [commit],
  );

  useEffect(() => {
    let cancel = false;
    (async () => {
      const stored = await loadTracks();
      if (cancel) return;
      const merged = mergeLibrary(stored);
      tracksRef.current = merged;
      setTracks(merged);
      setBooting(false);
      for (const track of merged) {
        if (cancel) return;
        if (isCurrentAnalysis(track)) continue;
        if (track.failure && track.origin === 'imported') continue;
        await prepare(track);
      }
    })().catch(() => {
      if (!cancel) setBooting(false);
    });
    return () => {
      cancel = true;
    };
  }, [prepare]);

  const updateTrack = useCallback(
    async (id: string, patch: Partial<TrackRecord>) => {
      const next = tracksRef.current.map((track) => (track.id === id ? { ...track, ...patch } : track));
      await commit(next);
    },
    [commit],
  );

  const removeTrack = useCallback(
    async (id: string) => {
      const track = tracksRef.current.find((item) => item.id === id);
      if (!track || track.origin !== 'imported') return;
      deleteAudio(track.audioUri);
      await commit(tracksRef.current.filter((item) => item.id !== id));
    },
    [commit],
  );

  const addTrack = useCallback(
    async (track: TrackRecord) => {
      const without = tracksRef.current.filter((item) => item.id !== track.id);
      await commit(orderTracks([...without, track]));
    },
    [commit],
  );

  const recordScore = useCallback(
    async (id: string, difficulty: Difficulty, score: ScoreState, tier: { stars: number; crowns: number; speed: number }) => {
      const accuracy = accuracyOf(score);
      const candidate: BestScore = {
        score: score.score,
        accuracy,
        maxCombo: score.maxCombo,
        rank: rankFor(accuracy),
        playedAt: Date.now(),
        stars: tier.stars,
        crowns: tier.crowns,
        speed: tier.speed,
      };
      const next = tracksRef.current.map((track) => {
        if (track.id !== id) return track;
        const previous = track.best[difficulty];
        const stars = Math.max(previous?.stars ?? 0, tier.stars);
        const crowns = Math.max(previous?.crowns ?? 0, tier.crowns);
        const speed = Math.max(previous?.speed ?? 1, tier.speed);
        const better =
          !previous ||
          candidate.score > previous.score ||
          (candidate.score === previous.score && candidate.accuracy > previous.accuracy);
        const merged: BestScore = better
          ? { ...candidate, stars, crowns, speed }
          : { ...previous, stars, crowns, speed };
        if (
          previous &&
          previous.score === merged.score &&
          previous.accuracy === merged.accuracy &&
          previous.stars === merged.stars &&
          previous.crowns === merged.crowns &&
          previous.speed === merged.speed
        ) {
          return track;
        }
        return { ...track, best: { ...track.best, [difficulty]: merged } };
      });
      await commit(next);
      return candidate;
    },
    [commit],
  );

  const retry = useCallback(
    (id: string) => {
      const track = tracksRef.current.find((item) => item.id === id);
      if (!track) return;
      const cleared = { ...track, failure: null };
      tracksRef.current = tracksRef.current.map((item) => (item.id === id ? cleared : item));
      setTracks(tracksRef.current);
      void prepare(cleared);
    },
    [prepare],
  );

  return (
    <LibraryContext.Provider value={{ tracks, booting, issues, updateTrack, removeTrack, addTrack, recordScore, retry }}>
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary(): LibraryApi {
  const value = useContext(LibraryContext);
  if (!value) throw new Error('Bibliothèque indisponible');
  return value;
}

function moduleId(assetId: StarterAssetId): number | string | { uri: string } {
  const starter = STARTERS.find((item) => item.assetId === assetId);
  return starter?.module ?? STARTERS[0].module;
}

function mergeLibrary(stored: TrackRecord[]): TrackRecord[] {
  const byId = new Map(stored.map((track) => [track.id, track]));
  const starters = STARTERS.map((definition) => {
    const existing = byId.get(definition.id);
    const base = starterSkeleton(definition);
    if (!existing) return base;
    if (isCurrentAnalysis(existing)) {
      return {
        ...base,
        ...existing,
        title: definition.title,
        subtitle: definition.subtitle,
        origin: 'builtin' as const,
        assetId: definition.assetId,
      };
    }
    return {
      ...base,
      best: existing.best ?? emptyBest(),
      wallpaperId: existing.wallpaperId ?? definition.wallpaperId,
      selectedDifficulty: existing.selectedDifficulty ?? 'normal',
    };
  });
  const imports = stored
    .filter((track) => track.origin === 'imported')
    .map(sanitizeImport)
    .sort((a, b) => b.createdAt - a.createdAt);
  return [...starters, ...imports];
}

function sanitizeImport(track: TrackRecord): TrackRecord {
  if (!track.audioUri?.startsWith('blob:')) return track;
  return { ...track, prepared: false, failure: copy.staleAudio };
}

function orderTracks(tracks: TrackRecord[]): TrackRecord[] {
  const starters = STARTERS.map((definition) => tracks.find((track) => track.id === definition.id)).filter(
    (track): track is TrackRecord => Boolean(track),
  );
  const imports = tracks
    .filter((track) => track.origin === 'imported')
    .sort((a, b) => b.createdAt - a.createdAt);
  return [...starters, ...imports];
}

function mergeAnalysis(track: TrackRecord, analysis: AnalysisResult): TrackRecord {
  return {
    ...track,
    durationMs: analysis.durationMs,
    bpm: analysis.bpm,
    brightness: analysis.brightness,
    peaks: analysis.peaks,
    wallpaperId: track.origin === 'builtin' ? track.wallpaperId : wallpaperForTrack(analysis.bpm, analysis.brightness),
    prepared: true,
    analysisVersion: ANALYSIS_VERSION,
    failure: null,
    beatmaps: analysis.beatmaps,
  };
}
