import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { copy } from '../../i18n/fr';
import { useLibrary } from '../../state/LibraryContext';
import { session } from '../../state/session';
import { GameView } from '../../ui/GameView';

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const trackId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const { tracks, recordScore } = useLibrary();
  const track = tracks.find((item) => item.id === trackId);

  if (!track || !track.prepared) {
    return (
      <View style={styles.missing}>
        <Text style={styles.text}>{track ? copy.preparing : copy.missing}</Text>
        <Pressable onPress={() => router.replace('/')}>
          <Text style={styles.link}>{copy.libraryBack}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ gestureEnabled: false, animation: 'fade' }} />
      <GameView
        track={track}
        difficulty={track.selectedDifficulty}
        onExit={() => router.back()}
        onComplete={(result) => {
          const previous = track.best[track.selectedDifficulty];
          const scored = result.score.score > 0 || result.stars > 0 || result.crowns > 0;
          const isRecord = result.score.score > 0 && (!previous || result.score.score > previous.score);
          session.setResult({
            trackId: track.id,
            title: track.title,
            difficulty: track.selectedDifficulty,
            wallpaperId: track.wallpaperId,
            score: result.score,
            accuracy: result.accuracy,
            rank: result.rank,
            stars: result.stars,
            crowns: result.crowns,
            speed: result.speed,
            bestScore: Math.max(previous?.score ?? 0, result.score.score),
            isRecord,
          });
          if (scored) {
            void recordScore(track.id, track.selectedDifficulty, result.score, {
              stars: result.stars,
              crowns: result.crowns,
              speed: result.speed,
            });
          }
          router.replace('/resultat');
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, backgroundColor: '#07060f', alignItems: 'center', justifyContent: 'center', gap: 12 },
  text: { color: '#fff', fontFamily: 'Outfit_500Medium', fontSize: 16 },
  link: { color: '#fff', fontFamily: 'Syne_700Bold', fontSize: 18 },
});
