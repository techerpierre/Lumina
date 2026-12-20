import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { copy } from '../i18n/fr';

export default function NotFound() {
  const router = useRouter();
  return (
    <View style={styles.root}>
      <Text style={styles.title}>{copy.missing}</Text>
      <Pressable onPress={() => router.replace('/')}>
        <Text style={styles.link}>{copy.libraryBack}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07060f', alignItems: 'center', justifyContent: 'center', gap: 12 },
  title: { color: '#fff', fontFamily: 'Outfit_500Medium', fontSize: 16 },
  link: { color: '#fff', fontFamily: 'Syne_700Bold', fontSize: 18 },
});
