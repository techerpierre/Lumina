export type WallpaperId = 'aurore' | 'tokyo' | 'crepuscule' | 'ocean' | 'velours' | 'carmin';

export interface WallpaperOrb {
  color: string;
  size: number;
  x: string;
  y: string;
  drift: number;
  duration: number;
}

export interface WallpaperParticle {
  left: string;
  top: string;
  size: number;
  duration: number;
  drift: number;
  opacity: number;
}

export interface Wallpaper {
  id: WallpaperId;
  nom: string;
  description: string;
  gradient: [string, string, string, string];
  glow: string;
  orbs: WallpaperOrb[];
  particles: WallpaperParticle[];
  tile: [string, string];
  tileGlow: string;
  accent: string;
  hit: string;
  ink: string;
}

function particles(seed: number, colorMix: number): WallpaperParticle[] {
  let state = seed;
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return Array.from({ length: 12 }, () => ({
    left: `${Math.round(next() * 100)}%`,
    top: `${Math.round(next() * 100)}%`,
    size: 2 + next() * 3.5,
    duration: 5200 + next() * 6400,
    drift: 10 + next() * 28,
    opacity: 0.25 + next() * 0.45 * colorMix,
  }));
}

export const WALLPAPERS: Record<WallpaperId, Wallpaper> = {
  aurore: {
    id: 'aurore',
    nom: 'Aurora Nocturne',
    description: 'Voiles violets et lueurs polaires',
    gradient: ['#100818', '#2a1468', '#12384a', '#070910'],
    glow: '#8a6cff',
    orbs: [
      { color: '#49e0c8', size: 220, x: '-8%', y: '8%', drift: 28, duration: 9000 },
      { color: '#b388ff', size: 280, x: '58%', y: '18%', drift: 36, duration: 11000 },
      { color: '#5b4dff', size: 180, x: '20%', y: '62%', drift: 22, duration: 8000 },
    ],
    particles: particles(11, 1),
    tile: ['#f7f4ff', '#a894ff'],
    tileGlow: '#c4b6ff',
    accent: '#d8ccff',
    hit: '#7ef6e4',
    ink: '#07060f',
  },
  tokyo: {
    id: 'tokyo',
    nom: 'Néon Tokyo',
    description: 'Magenta, cyan, pluie de nuit',
    gradient: ['#160212', '#3c0834', '#071833', '#070712'],
    glow: '#ff2bd6',
    orbs: [
      { color: '#ff2bd6', size: 240, x: '62%', y: '6%', drift: 24, duration: 7600 },
      { color: '#21f0ff', size: 200, x: '-12%', y: '28%', drift: 32, duration: 9800 },
      { color: '#7a1ea8', size: 260, x: '18%', y: '68%', drift: 20, duration: 8400 },
    ],
    particles: particles(29, 1),
    tile: ['#fff0fb', '#ff4ad2'],
    tileGlow: '#ff8ae4',
    accent: '#9af7ff',
    hit: '#21f0ff',
    ink: '#07060f',
  },
  crepuscule: {
    id: 'crepuscule',
    nom: 'Crépuscule Doré',
    description: 'Ambre, rose et prune',
    gradient: ['#1c0c10', '#4a2416', '#6a3050', '#12080c'],
    glow: '#ffb25e',
    orbs: [
      { color: '#ffb25e', size: 260, x: '50%', y: '4%', drift: 22, duration: 10000 },
      { color: '#ff6b8a', size: 210, x: '-10%', y: '36%', drift: 30, duration: 8600 },
      { color: '#ffd7a1', size: 160, x: '30%', y: '70%', drift: 18, duration: 9200 },
    ],
    particles: particles(47, 0.9),
    tile: ['#fff6e8', '#ffb15a'],
    tileGlow: '#ffd39a',
    accent: '#ffd7b0',
    hit: '#ffe0a3',
    ink: '#14080c',
  },
  ocean: {
    id: 'ocean',
    nom: 'Océan Synth',
    description: 'Lagon profond et écume',
    gradient: ['#03141c', '#063248', '#0a4e68', '#061016'],
    glow: '#1ee0c0',
    orbs: [
      { color: '#1ee0c0', size: 230, x: '60%', y: '12%', drift: 26, duration: 9400 },
      { color: '#3d7dff', size: 250, x: '-14%', y: '40%', drift: 34, duration: 11200 },
      { color: '#7af0ff', size: 150, x: '24%', y: '72%', drift: 16, duration: 7800 },
    ],
    particles: particles(71, 1),
    tile: ['#e9fffb', '#3ee0c8'],
    tileGlow: '#9ff7ea',
    accent: '#b8fff4',
    hit: '#7af0ff',
    ink: '#041016',
  },
  velours: {
    id: 'velours',
    nom: 'Velours Émeraude',
    description: 'Forêt noire et fil d’or',
    gradient: ['#07140f', '#0e2c22', '#163628', '#070f0c'],
    glow: '#1fa971',
    orbs: [
      { color: '#1fa971', size: 240, x: '-8%', y: '14%', drift: 20, duration: 10800 },
      { color: '#d6b25e', size: 170, x: '64%', y: '22%', drift: 24, duration: 9000 },
      { color: '#0e6b4a', size: 220, x: '22%', y: '66%', drift: 18, duration: 9600 },
    ],
    particles: particles(97, 0.85),
    tile: ['#edfff6', '#3dcc8c'],
    tileGlow: '#9be7c4',
    accent: '#e6d7a4',
    hit: '#e6d7a4',
    ink: '#06110d',
  },
  carmin: {
    id: 'carmin',
    nom: 'Nuit Carmin',
    description: 'Rouge profond, braise',
    gradient: ['#18060a', '#3d0d18', '#5c1628', '#10060a'],
    glow: '#ff3355',
    orbs: [
      { color: '#ff3355', size: 230, x: '58%', y: '8%', drift: 22, duration: 8200 },
      { color: '#ff8a5b', size: 180, x: '-12%', y: '34%', drift: 28, duration: 9800 },
      { color: '#6a1024', size: 250, x: '16%', y: '64%', drift: 16, duration: 8800 },
    ],
    particles: particles(131, 1),
    tile: ['#ffe9ee', '#ff4d6a'],
    tileGlow: '#ff9aab',
    accent: '#ffc1cb',
    hit: '#ffb199',
    ink: '#12060a',
  },
};

export const WALLPAPER_LIST: Wallpaper[] = [
  WALLPAPERS.aurore,
  WALLPAPERS.tokyo,
  WALLPAPERS.crepuscule,
  WALLPAPERS.ocean,
  WALLPAPERS.velours,
  WALLPAPERS.carmin,
];

export function wallpaperForTrack(bpm: number, brightness: number): WallpaperId {
  if (bpm >= 118 && brightness >= 0.22) return 'tokyo';
  if (bpm >= 118) return 'carmin';
  if (bpm <= 88 && brightness < 0.16) return 'crepuscule';
  if (bpm <= 104 && brightness >= 0.16) return 'aurore';
  if (brightness < 0.14) return 'velours';
  return 'ocean';
}

export function getWallpaper(id: string): Wallpaper {
  if (id in WALLPAPERS) return WALLPAPERS[id as WallpaperId];
  return WALLPAPERS.aurore;
}
