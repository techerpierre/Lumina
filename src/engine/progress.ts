export type TierCount = 0 | 1 | 2 | 3;

export function starsForProgress(ratio: number): TierCount {
  if (ratio >= 1) return 3;
  if (ratio >= 2 / 3) return 2;
  if (ratio >= 1 / 3) return 1;
  return 0;
}

/** Boucle 1 = couronne 1 à 1,20×, puis 1,40×, 1,60×, et une légère accélération ensuite. */
export function speedForLoop(loop: number): number {
  if (loop <= 0) return 1;
  if (loop === 1) return 1.2;
  if (loop === 2) return 1.4;
  if (loop === 3) return 1.6;
  return Math.min(2, Math.round((1.6 + (loop - 3) * 0.05) * 100) / 100);
}

export function crownsForLoop(loop: number): TierCount {
  return Math.min(3, Math.max(0, loop)) as TierCount;
}

export function formatSpeed(speed: number): string {
  const text = speed.toFixed(2).replace('.', ',').replace(/0+$/, '').replace(/,$/, '');
  return text;
}

export function starBanner(stars: TierCount): string {
  return `Étoile ${stars}`;
}

export function crownBanner(crowns: TierCount, speed: number): string {
  return `Couronne ${crowns} · Vitesse x${formatSpeed(speed)} !`;
}

export interface RunTier {
  stars: TierCount;
  crowns: TierCount;
  loop: number;
  speed: number;
}

export function emptyTier(): RunTier {
  return { stars: 0, crowns: 0, loop: 0, speed: 1 };
}

export function revealStars(tier: RunTier, positionMs: number, durationMs: number): { tier: RunTier; banner: string | null } {
  if (tier.loop > 0 || durationMs <= 0) return { tier, banner: null };
  const stars = starsForProgress(positionMs / durationMs);
  if (stars <= tier.stars || stars === 3) return { tier, banner: null };
  return { tier: { ...tier, stars }, banner: starBanner(stars) };
}

export function enterNextLoop(tier: RunTier): { tier: RunTier; banner: string } {
  const loop = tier.loop + 1;
  const crowns = crownsForLoop(loop);
  const speed = speedForLoop(loop);
  return {
    tier: { stars: 3, crowns, loop, speed },
    banner: crownBanner(crowns, speed),
  };
}
