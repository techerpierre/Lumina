import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { getWallpaper, type Wallpaper, type WallpaperId, type WallpaperOrb, type WallpaperParticle } from '../content/wallpapers';

export function ThemeBackground({
  wallpaperId,
  energy,
}: {
  wallpaperId: WallpaperId | string;
  energy?: SharedValue<number>;
}) {
  const theme = getWallpaper(wallpaperId);
  return (
    <View style={[StyleSheet.absoluteFill, styles.stage]} pointerEvents="none">
      <LinearGradient colors={theme.gradient} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={['transparent', theme.glow, 'transparent']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={[StyleSheet.absoluteFill, { opacity: 0.28 }]}
      />
      {theme.orbs.map((orb) => (
        <Orb key={`${orb.color}-${orb.x}`} orb={orb} />
      ))}
      {theme.particles.map((particle, index) => (
        <Particle key={`${particle.left}-${particle.top}-${index}`} particle={particle} color={theme.accent} />
      ))}
      <EnergyGlow color={theme.glow} energy={energy} />
      <LinearGradient
        colors={['rgba(0,0,0,0.12)', 'transparent', 'rgba(0,0,0,0.55)']}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

export function ThemeArtwork({
  wallpaperId,
  peaks,
}: {
  wallpaperId: string;
  peaks: number[];
}) {
  const theme = getWallpaper(wallpaperId);
  const bars = peaks.length > 0 ? peaks.filter((_, index) => index % 3 === 0).slice(0, 16) : Array.from({ length: 16 }, (_, index) => 0.2 + (index % 5) * 0.1);
  return (
    <View style={styles.art}>
      <LinearGradient colors={theme.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[styles.blob, { backgroundColor: theme.orbs[0].color, top: -18, right: -20, width: 78, height: 78 }]} />
      <View style={[styles.blob, { backgroundColor: theme.orbs[1].color, bottom: -16, left: -14, width: 64, height: 64 }]} />
      <View style={styles.bars}>
        {bars.map((peak, index) => (
          <View
            key={index}
            style={{
              width: 3,
              height: 6 + peak * 34,
              borderRadius: 2,
              backgroundColor: theme.accent,
              opacity: 0.9,
            }}
          />
        ))}
      </View>
    </View>
  );
}

function Orb({ orb }: { orb: WallpaperOrb }) {
  const shift = useSharedValue(0);
  useEffect(() => {
    shift.value = withRepeat(
      withTiming(1, { duration: orb.duration, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [orb.duration, shift]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.28 + shift.value * 0.22,
    transform: [
      { translateX: (shift.value - 0.5) * orb.drift },
      { translateY: (0.5 - shift.value) * orb.drift * 0.7 },
    ],
  }));
  return (
    <Animated.View
      style={[
        styles.blob,
        style,
        {
          backgroundColor: orb.color,
          width: orb.size,
          height: orb.size,
          left: orb.x,
          top: orb.y,
        },
      ]}
    />
  );
}

function Particle({ particle, color }: { particle: WallpaperParticle; color: string }) {
  const shift = useSharedValue(0);
  useEffect(() => {
    shift.value = withRepeat(
      withTiming(1, { duration: particle.duration, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [particle.duration, shift]);
  const style = useAnimatedStyle(() => ({
    opacity: particle.opacity * (0.45 + shift.value * 0.55),
    transform: [{ translateY: (shift.value - 0.5) * particle.drift }],
  }));
  return (
    <Animated.View
      style={[
        styles.particle,
        style,
        {
          backgroundColor: color,
          width: particle.size,
          height: particle.size,
          left: particle.left,
          top: particle.top,
        },
      ]}
    />
  );
}

function EnergyGlow({ color, energy }: { color: string; energy?: SharedValue<number> }) {
  const local = useSharedValue(0);
  useEffect(() => {
    if (energy) return;
    local.value = withRepeat(withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [energy, local]);
  const style = useAnimatedStyle(() => {
    const amount = energy ? energy.value : local.value * 0.35;
    return {
      opacity: 0.12 + amount * 0.5,
      transform: [{ scale: 0.92 + amount * 0.16 }],
    };
  });
  return <Animated.View style={[styles.glow, { backgroundColor: color }, style]} />;
}

export function themeOf(id: string): Wallpaper {
  return getWallpaper(id);
}

const styles = StyleSheet.create({
  stage: {
    overflow: 'hidden',
  },
  blob: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.45,
  },
  particle: {
    position: 'absolute',
    borderRadius: 99,
  },
  glow: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 200,
    left: '18%',
    top: '38%',
  },
  art: {
    width: 104,
    height: 128,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#120818',
  },
  bars: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 12,
    height: 42,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
});
