import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TrackRecord } from '../model/track';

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
    return parsed.tracks.filter((track) => track && typeof track.id === 'string');
  } catch {
    return [];
  }
}

export async function persistTracks(tracks: TrackRecord[]): Promise<void> {
  const payload: StoreShape = { version: 1, tracks };
  await AsyncStorage.setItem(KEY, JSON.stringify(payload));
}
