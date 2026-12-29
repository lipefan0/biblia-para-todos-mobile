import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { VersionPicker } from '@/components/version-picker';
import { Spacing } from '@/constants/theme';
import { useReaderSettings } from '@/contexts/reader-settings';
import { useThemePreference } from '@/contexts/theme-preference';
import { useAsyncData } from '@/hooks/use-async-data';
import { formatReference } from '@/lib/books';
import { readHref, SHORTCUTS } from '@/lib/routes';
import { THEME_OPTIONS } from '@/lib/theme';
import { PT_VERSIONS, versionCode } from '@/lib/versions';
import { bibleApi } from '@/services/bible-api';

export default function HomeScreen() {
  const { version, setVersion } = useReaderSettings();
  const { preference, setPreference } = useThemePreference();
  const verse = useAsyncData(`random:${version}`, () => bibleApi.getRandomVerse(version));

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <ThemedText type="subtitle">Bíblia para Todos</ThemedText>
          <ThemedText themeColor="textSecondary">Um versículo para começar o dia.</ThemedText>
        </View>

        <ThemedView type="backgroundElement" style={styles.card}>
          {verse.status === 'loading' && <StateView kind="loading" message="Buscando um versículo…" />}
          {verse.status === 'error' && <StateView kind="error" message={verse.error.message} onRetry={verse.retry} />}
          {verse.status === 'success' && (
            <>
              <ThemedText style={styles.verseText} accessibilityRole="text">
                “{verse.data.text.trim()}”
              </ThemedText>
              <ThemedText type="smallBold" themeColor="accent">
                {formatReference(verse.data.book.name, verse.data.chapter, verse.data.number)} · {versionCode(version)}
              </ThemedText>
              <View style={styles.actions}>
                <Button label="Outro versículo" variant="secondary" onPress={verse.retry} style={styles.action} />
                <Button
                  label="Ler capítulo completo"
                  style={styles.action}
                  onPress={() =>
                    router.push(
                      readHref({ abbrev: verse.data.book.abbrev, chapter: verse.data.chapter, verse: verse.data.number }),
                    )
                  }
                />
              </View>
            </>
          )}
        </ThemedView>

        <View style={styles.section}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            Versão
          </ThemedText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {PT_VERSIONS.map((v) => (
              <Chip
                key={v.code}
                label={versionCode(v.code)}
                selected={v.code === version}
                accessibilityLabel={`Versão ${v.label}`}
                onPress={() => setVersion(v.code)}
              />
            ))}
          </ScrollView>
          <VersionPicker />
        </View>

        <View style={styles.section}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            Aparência
          </ThemedText>
          <View style={styles.shortcuts}>
            {THEME_OPTIONS.map((option) => (
              <Chip
                key={option.label}
                label={option.label}
                selected={option.value === preference}
                accessibilityLabel={`Tema ${option.label.toLowerCase()}`}
                onPress={() => setPreference(option.value)}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            Atalhos
          </ThemedText>
          <View style={styles.shortcuts}>
            {SHORTCUTS.map((s) => (
              <Chip
                key={s.abbrev}
                label={s.label}
                accessibilityLabel={`Ler ${s.label} capítulo 1`}
                onPress={() => router.push(readHref({ abbrev: s.abbrev, chapter: 1 }))}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.three, gap: Spacing.four },
  header: { gap: Spacing.one },
  card: { borderRadius: Spacing.four, padding: Spacing.four, gap: Spacing.three, minHeight: 200 },
  verseText: { fontSize: 20, lineHeight: 30 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  action: { flexGrow: 1 },
  section: { gap: Spacing.two },
  chips: { gap: Spacing.two, paddingRight: Spacing.three },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
