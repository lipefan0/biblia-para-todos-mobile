import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { VersionPicker } from '@/components/version-picker';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useReaderSettings } from '@/contexts/reader-settings';
import { useReadingModes } from '@/contexts/reading-modes';
import { useThemePreference } from '@/contexts/theme-preference';
import { useAsyncData } from '@/hooks/use-async-data';
import { formatReference } from '@/lib/books';
import { bookNameOf } from '@/lib/canon';
import { MODE_INFO, MODE_OPTIONS, positionLabel, resumeReference, startReference, type ReadingModeId } from '@/lib/reading-modes';
import type { ModeProgress } from '@/lib/reading-progress';
import { readHref, SHORTCUTS } from '@/lib/routes';
import { THEME_OPTIONS } from '@/lib/theme';
import { PT_VERSIONS, versionCode } from '@/lib/versions';
import { bibleApi } from '@/services/bible-api';

export default function HomeScreen() {
  const { version, setVersion } = useReaderSettings();
  const { preference, setPreference } = useThemePreference();
  const books = useAsyncData('books', () => bibleApi.getBooks());
  const { activeMode, setActiveMode, progressOf } = useReadingModes();
  const verse = useAsyncData(`random:${version}`, () => bibleApi.getRandomVerse(version));

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <ThemedText type="subtitle">Bíblia para Todos</ThemedText>
          <ThemedText themeColor="textSecondary">Um versículo para começar o dia.</ThemedText>
        </View>

        <ContinueReading
          mode={activeMode}
          onModeChange={setActiveMode}
          progress={progressOf(activeMode)}
          books={books.status === 'success' ? books.data : undefined}
        />

        <ThemedView type="backgroundElement" style={styles.card}>
          {verse.status === 'loading' && <StateView kind="loading" message="Buscando um versículo…" />}
          {verse.status === 'error' && <StateView kind="error" message={verse.error.message} onRetry={verse.retry} />}
          {verse.status === 'success' && (
            <>
              <ThemedText type="lead" style={styles.verseText} accessibilityRole="text">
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
                      readHref({ abbrev: verse.data.book.abbrev, chapter: verse.data.chapter, verse: verse.data.number }, { mode: 'normal' }),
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
                onPress={() => router.push(readHref({ abbrev: s.abbrev, chapter: 1 }, { mode: 'normal' }))}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

type ContinueProps = {
  mode: ReadingModeId;
  onModeChange: (mode: ReadingModeId) => void;
  progress: ModeProgress;
  books?: readonly { abbrev: string; name: string }[];
};

/** Leva o usuário de volta ao ponto em que parou no modo ativo (ou convida a começar). */
function ContinueReading({ mode, onModeChange, progress, books }: ContinueProps) {
  const resume = resumeReference(mode, progress.lastPosition, progress.completedChapters);
  const target = resume ?? startReference(mode);
  const targetName = `${bookNameOf(target.abbrev, books)} ${target.chapter}`;

  return (
    <View style={styles.continue}>
      <SegmentedControl
        size="sm"
        accessibilityLabel="Modo de leitura"
        options={MODE_OPTIONS}
        value={mode}
        onChange={onModeChange}
      />
      <ThemedText type="caption" themeColor="textSecondary" selectable>
        {resume ? positionLabel(mode, resume, books) : MODE_INFO[mode].fullLabel}
      </ThemedText>
      <ThemedText type="subtitle" style={styles.reference}>
        {resume ? targetName : 'Comece sua leitura'}
      </ThemedText>
      <Button
        label={resume ? `Continuar em ${targetName}` : `Começar por ${targetName}`}
        onPress={() => router.push(readHref(target, { mode }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  continue: { gap: Spacing.two },
  reference: { fontFamily: Fonts.serif },
  content: { padding: Spacing.three, gap: Spacing.four },
  header: { gap: Spacing.one },
  card: { borderRadius: Radius.xl, borderCurve: 'continuous',  padding: Spacing.four, gap: Spacing.three, minHeight: 200 },
  verseText: { fontFamily: Fonts.serif },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  action: { flexGrow: 1 },
  section: { gap: Spacing.two },
  chips: { gap: Spacing.two, paddingRight: Spacing.three },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
