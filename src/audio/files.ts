import { Asset } from 'expo-asset';
import type { DocumentPickerAsset } from 'expo-document-picker';
import { Platform } from 'react-native';
import { deleteAudioBytes, getAudioBytes, putAudioBytes } from '../storage/audioDb';

export async function readModuleBytes(moduleId: number | string | { uri: string }): Promise<Uint8Array> {
  if (typeof moduleId === 'string') return readUriBytes(moduleId);
  if (typeof moduleId === 'object') return readUriBytes(moduleId.uri);
  const asset = Asset.fromModule(moduleId);
  if (!asset.localUri && !asset.downloaded) await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  return readUriBytes(uri);
}

export async function bytesFromPicked(asset: DocumentPickerAsset): Promise<Uint8Array> {
  if (asset.file) return new Uint8Array(await asset.file.arrayBuffer());
  if (asset.base64) return base64ToBytes(asset.base64);
  return readUriBytes(asset.uri);
}

export async function readUriBytes(uri: string): Promise<Uint8Array> {
  if (uri.startsWith('idb://')) {
    const bytes = await getAudioBytes(uri.slice('idb://'.length));
    if (!bytes) throw new Error('read');
    return bytes;
  }
  if (uri.startsWith('data:')) {
    const base64 = uri.slice(uri.indexOf(',') + 1);
    return base64ToBytes(base64);
  }
  if (uri.startsWith('http://') || uri.startsWith('https://') || uri.startsWith('blob:')) {
    const response = await fetch(uri);
    if (!response.ok) throw new Error('read');
    return new Uint8Array(await response.arrayBuffer());
  }
  if (Platform.OS !== 'web') {
    try {
      const { File } = await import('expo-file-system');
      const file = new File(uri);
      if (file.exists) return await file.bytes();
    } catch {
      // Le secours fetch couvre certains URI de cache.
    }
  }
  const response = await fetch(uri);
  if (!response.ok) throw new Error('read');
  return new Uint8Array(await response.arrayBuffer());
}

export async function persistAudio(id: string, bytes: Uint8Array, extension: string): Promise<string> {
  const safeExt = extension.startsWith('.') ? extension : `.${extension}`;
  if (Platform.OS === 'web') {
    const key = `${id}${safeExt}`;
    await putAudioBytes(key, bytes);
    return `idb://${key}`;
  }
  try {
    const { Directory, File, Paths } = await import('expo-file-system');
    const dir = new Directory(Paths.document, 'lumina');
    dir.create({ intermediates: true, idempotent: true });
    const file = new File(dir, `${id}${safeExt}`);
    file.create({ overwrite: true, intermediates: true });
    await file.write(bytes);
    return file.uri;
  } catch (error) {
    if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/octet-stream' });
      return URL.createObjectURL(blob);
    }
    throw error;
  }
}

export function deleteAudio(uri?: string): void {
  if (!uri || uri.startsWith('blob:') || uri.startsWith('http')) return;
  if (uri.startsWith('idb://')) {
    void deleteAudioBytes(uri.slice('idb://'.length)).catch(() => undefined);
    return;
  }
  if (Platform.OS === 'web') return;
  void import('expo-file-system')
    .then(({ File }) => {
      const file = new File(uri);
      if (file.exists) file.delete();
    })
    .catch(() => undefined);
}

export function extensionFor(name: string, mime?: string): string {
  const match = name.match(/\.(wav|mp3|m4a|aac|flac|aiff|aif|caf|ogg|webm)$/i);
  if (match) return match[0].toLowerCase();
  if (mime?.includes('mpeg')) return '.mp3';
  if (mime?.includes('wav')) return '.wav';
  if (mime?.includes('flac')) return '.flac';
  if (mime?.includes('mp4') || mime?.includes('aac')) return '.m4a';
  return '.audio';
}

export function titleFromFile(name: string): string {
  const base = name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();
  if (!base) return 'Morceau importé';
  return base.replace(/(^|\s)(\p{L})/gu, (_match, space: string, letter: string) => space + letter.toLocaleUpperCase('fr'));
}

const MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
  aiff: 'audio/aiff',
  aif: 'audio/aiff',
  caf: 'audio/x-caf',
};

export type PlaybackSource = number | string | { uri: string };

export function sourceUri(source: PlaybackSource | null | undefined): string | undefined {
  if (typeof source === 'string') return source;
  if (source && typeof source === 'object' && typeof source.uri === 'string') return source.uri;
  return undefined;
}

/** Transforme un son stocké dans le navigateur en URL lisible par le lecteur. */
export async function materializeSource(source: PlaybackSource): Promise<PlaybackSource> {
  const uri = sourceUri(source);
  if (!uri?.startsWith('idb://')) return source;
  const bytes = await readUriBytes(uri);
  const ext = uri.split('.').pop()?.toLowerCase() ?? 'wav';
  const blob = new Blob([new Uint8Array(bytes)], { type: MIME[ext] ?? 'application/octet-stream' });
  return { uri: URL.createObjectURL(blob) };
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = globalThis.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
