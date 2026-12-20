import aurore from '../../assets/tracks/aurore.wav';
import maree from '../../assets/tracks/maree.wav';
import tokyo from '../../assets/tracks/tokyo.wav';
import type { TrackRecord } from '../model/track';
import { emptyBeatmaps, emptyBest } from '../model/track';
import { ANALYSIS_VERSION } from '../engine/types';

export const STARTER_MODULES = {
  aurore,
  tokyo,
  maree,
} as const;

export type StarterAssetId = keyof typeof STARTER_MODULES;

export interface StarterDefinition {
  id: string;
  assetId: StarterAssetId;
  title: string;
  subtitle: string;
  wallpaperId: TrackRecord['wallpaperId'];
  durationMs: number;
  bpm: number;
  module: number | string | { uri: string };
}

export const STARTERS: StarterDefinition[] = [
  {
    id: 'builtin-aurore',
    assetId: 'aurore',
    title: 'Aurore Blanche',
    subtitle: 'Cloches nocturnes',
    wallpaperId: 'aurore',
    durationMs: 31500,
    bpm: 96,
    module: STARTER_MODULES.aurore,
  },
  {
    id: 'builtin-tokyo',
    assetId: 'tokyo',
    title: 'Tokyo Minuit',
    subtitle: 'Stabs néon',
    wallpaperId: 'tokyo',
    durationMs: 31200,
    bpm: 128,
    module: STARTER_MODULES.tokyo,
  },
  {
    id: 'builtin-maree',
    assetId: 'maree',
    title: 'Marée Dorée',
    subtitle: 'Cordes du soir',
    wallpaperId: 'crepuscule',
    durationMs: 33200,
    bpm: 76,
    module: STARTER_MODULES.maree,
  },
];

export function starterSkeleton(def: StarterDefinition): TrackRecord {
  return {
    id: def.id,
    title: def.title,
    subtitle: def.subtitle,
    origin: 'builtin',
    assetId: def.assetId,
    durationMs: def.durationMs,
    bpm: def.bpm,
    brightness: 0.2,
    peaks: [],
    wallpaperId: def.wallpaperId,
    selectedDifficulty: 'normal',
    prepared: false,
    analysisVersion: 0,
    failure: null,
    beatmaps: emptyBeatmaps(),
    best: emptyBest(),
    createdAt: 0,
  };
}

export function starterById(assetId: StarterAssetId): StarterDefinition {
  const found = STARTERS.find((starter) => starter.assetId === assetId);
  if (!found) return STARTERS[0];
  return found;
}

export function audioSourceFor(
  track: Pick<TrackRecord, 'origin' | 'assetId' | 'audioUri'>,
): number | string | { uri: string } {
  if (track.origin === 'builtin' && track.assetId && track.assetId in STARTER_MODULES) {
    return STARTER_MODULES[track.assetId];
  }
  return { uri: track.audioUri ?? '' };
}

export { ANALYSIS_VERSION };
