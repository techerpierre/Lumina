import AsyncStorage from '@react-native-async-storage/async-storage';
import { normalizeBest, type TrackRecord } from '../model/track';
import { DIFFICULTIES } from '../engine/types';

const KEY = 'lumina.library.v1';

interface StoreShape {
  version: 1;
  tracks: TrackRecord[];
}

export async function loadTracks(): Promise<TrackRecord[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as StoreShape;
    if (parsed.version !== 1 || !Array.isArray(parsed.tracks)) return [];
    return parsed.tracks.filter((track) => track && typeof track.id === 'string').map(reviveTrack);
  } catch {
    return [];
  }
}

function reviveTrack(track: TrackRecord): TrackRecord {
  const best = { ...track.best };
  for (const difficulty of DIFFICULTIES) best[difficulty] = normalizeBest(best[difficulty]);
  return { ...track, best };
}

export async function persistTracks(tracks: TrackRecord[]): Promise<void> {
  const payload: StoreShape = { version: 1, tracks };
  await AsyncStorage.setItem(KEY, JSON.stringify(payload));
}
