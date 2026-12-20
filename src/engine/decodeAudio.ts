import { Audio, decodeSync, sniff, AudioboxError } from 'audiobox';
import { decodeFlac } from 'audiobox/flac';
import { decodeMp3 } from 'audiobox/mp3';

export type DecodeFailureCode = 'format' | 'corrupt' | 'too-short' | 'too-long' | 'silent';

export class DecodeFailure extends Error {
  readonly code: DecodeFailureCode;

  constructor(code: DecodeFailureCode) {
    super(code);
    this.name = 'DecodeFailure';
    this.code = code;
  }
}

export interface DecodedPcm {
  samples: Float32Array;
  sampleRate: number;
}

interface WebAudioBuffer {
  numberOfChannels: number;
  sampleRate: number;
  length: number;
  getChannelData(channel: number): Float32Array;
}

interface WebAudioContext {
  decodeAudioData(buffer: ArrayBuffer): Promise<WebAudioBuffer>;
  close?: () => Promise<void> | void;
}

/**
 * Décode un fichier audio entièrement en local.
 * WAV, AIFF, AU, CAF passent par le décodeur synchrone ; MP3 et FLAC par
 * leurs décodeurs JavaScript. Sur le web, l'API Web Audio sert de secours
 * pour le M4A et les conteneurs qu'audiobox ne lit pas.
 */
export async function decodeAudioBytes(bytes: Uint8Array): Promise<DecodedPcm> {
  if (bytes.byteLength < 32) throw new DecodeFailure('corrupt');
  const sniffed = sniff(bytes);

  try {
    if (sniffed.kind === 'supported') {
      if (sniffed.format === 'mp3') return monoFromChannels(decodeMp3(bytes));
      if (sniffed.format === 'flac') return monoFromChannels(decodeFlac(bytes));
      const audio = decodeSync(bytes);
      return { samples: audio.toMono().channelData(0), sampleRate: audio.sampleRate };
    }
  } catch (error) {
    const web = await tryWebAudio(bytes);
    if (web) return web;
    if (error instanceof AudioboxError && error.code === 'UNSUPPORTED_FORMAT') {
      throw new DecodeFailure('format');
    }
    throw new DecodeFailure('corrupt');
  }

  const web = await tryWebAudio(bytes);
  if (web) return web;
  if (sniffed.kind === 'unsupported') throw new DecodeFailure('format');
  throw new DecodeFailure('corrupt');
}

function monoFromChannels(decoded: { channelData: Float32Array[]; sampleRate: number }): DecodedPcm {
  const audio = new Audio(decoded.channelData, decoded.sampleRate).toMono();
  return { samples: audio.channelData(0), sampleRate: audio.sampleRate };
}

async function tryWebAudio(bytes: Uint8Array): Promise<DecodedPcm | null> {
  const scope = globalThis as {
    AudioContext?: new () => WebAudioContext;
    webkitAudioContext?: new () => WebAudioContext;
  };
  const Context = scope.AudioContext ?? scope.webkitAudioContext;
  if (!Context) return null;
  const context = new Context();
  try {
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const buffer = await context.decodeAudioData(copy);
    const channels = buffer.numberOfChannels;
    const mono = new Float32Array(buffer.length);
    const scale = 1 / channels;
    for (let channel = 0; channel < channels; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < data.length; i++) mono[i] += data[i] * scale;
    }
    return { samples: mono, sampleRate: buffer.sampleRate };
  } catch {
    return null;
  } finally {
    await context.close?.();
  }
}
