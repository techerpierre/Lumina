import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WALLPAPER_LIST, getWallpaper, type WallpaperId } from '../content/wallpapers';
import { copy, difficultyHint, difficultyLabel } from '../i18n/fr';
import type { Difficulty } from '../engine/types';
import { DIFFICULTIES } from '../engine/types';
import { ThemeArtwork } from './ThemeBackground';

export function DifficultyPicker({
  value,
  onChange,
}: {
  value: Difficulty;
  onChange: (difficulty: Difficulty) => void;
}) {
  return (
    <View style={styles.block}>
      <Text style={styles.label}>{copy.difficulty}</Text>
      <View style={styles.segment}>
        {DIFFICULTIES.map((difficulty) => {
          const selected = difficulty === value;
          return (
            <Pressable
              key={difficulty}
              onPress={() => onChange(difficulty)}
              style={[styles.segmentItem, selected && styles.segmentOn]}
            >
              <Text style={[styles.segmentText, selected && styles.segmentTextOn]}>{difficultyLabel[difficulty]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>{difficultyHint[value]}</Text>
    </View>
  );
}

export function WallpaperPicker({
  value,
  onChange,
}: {
  value: WallpaperId | string;
  onChange: (id: WallpaperId) => void;
}) {
  return (
    <View style={styles.block}>
      <Text style={styles.label}>{copy.wallpaper}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroller} contentContainerStyle={styles.row}>
        {WALLPAPER_LIST.map((wallpaper) => {
          const selected = wallpaper.id === value;
          const theme = getWallpaper(wallpaper.id);
          return (
            <Pressable key={wallpaper.id} onPress={() => onChange(wallpaper.id)} style={styles.choice}>
              <View style={[styles.frame, selected && { borderColor: theme.hit }]}>
                <ThemeArtwork wallpaperId={wallpaper.id} peaks={[]} />
              </View>
              <Text style={[styles.choiceName, selected && { color: '#fff' }]} numberOfLines={1}>
                {wallpaper.nom}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: 10,
  },
  label: {
    color: 'rgba(255,255,255,0.62)',
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  segmentOn: {
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  segmentText: {
    color: 'rgba(255,255,255,0.62)',
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
  },
  segmentTextOn: {
    color: '#fff',
  },
  hint: {
    color: 'rgba(255,255,255,0.55)',
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
  },
  scroller: {
    width: '100%',
    flexGrow: 0,
  },
  row: {
    gap: 12,
    paddingRight: 12,
  },
  choice: {
    width: 112,
    gap: 8,
  },
  frame: {
    borderRadius: 26,
    borderWidth: 2,
    borderColor: 'transparent',
    padding: 2,
  },
  choiceName: {
    color: 'rgba(255,255,255,0.7)',
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    textAlign: 'center',
  },
});
