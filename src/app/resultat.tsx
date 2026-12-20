import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { session } from '../state/session';
import { ResultsView } from '../ui/ResultsView';

export default function ResultScreen() {
  const router = useRouter();
  const result = session.getResult();

  useEffect(() => {
    if (!result) router.replace('/');
  }, [result, router]);

  if (!result) return null;

  return (
    <ResultsView
      title={result.title}
      wallpaperId={result.wallpaperId}
      difficulty={result.difficulty}
      score={result.score}
      accuracy={result.accuracy}
      rank={result.rank}
      stars={result.stars}
      crowns={result.crowns}
      speed={result.speed}
      bestScore={result.bestScore}
      isRecord={result.isRecord}
      onReplay={() => router.replace(`/jeu/${result.trackId}`)}
      onLibrary={() => router.replace('/')}
    />
  );
}
