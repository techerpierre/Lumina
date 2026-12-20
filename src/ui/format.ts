export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0:00';
  const total = Math.round(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function formatPercent(accuracy: number): string {
  return `${Math.round(accuracy * 100)} %`;
}

export function formatScore(score: number): string {
  return Math.round(score).toLocaleString('fr-FR');
}
