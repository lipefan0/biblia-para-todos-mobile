import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { PagedChapter } from '@/components/paged-chapter';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemeToggle } from '@/components/theme-toggle';
import { VersionPicker } from '@/components/version-picker';
import { Spacing } from '@/constants/theme';
import { useReaderSettings } from '@/contexts/reader-settings';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { findBook, formatReference } from '@/lib/books';
import { parseChapterParam, parseVerseParam } from '@/lib/chapters';
import { isLastPageParam, readHref } from '@/lib/routes';
import { bibleApi } from '@/services/bible-api';
import type { Book, Chapter } from '@/types/bible';

type Loaded = { book: Book; chapter: Chapter };

export default function ReadScreen() {
  const theme = useTheme();
  const { version, fontScale, fontIndex, changeFont } = useReaderSettings();
  const params = useLocalSearchParams<{ abbrev: string; chapter: string; verse?: string; pagina?: string }>();
  const abbrev = params.abbrev;
  const targetVerse = parseVerseParam(params.verse);
  const openAtLastPage = isLastPageParam(params.pagina);

  // Último versículo que o usuário lia neste capítulo: sobrevive à troca de versão.
  const chapterKey = `${abbrev}:${params.chapter}`;
  const [reading, setReading] = useState<{ key: string; verse: number } | null>(null);
  const startVerse = reading?.key === chapterKey ? reading.verse : targetVerse;

  const data = useAsyncData<Loaded>(`read:${version}:${abbrev}:${params.chapter}`, async () => {
    const book = findBook(await bibleApi.getBooks(), abbrev);
    if (!book) throw new Error('Livro não encontrado.');
    const number = parseChapterParam(params.chapter, book.chapters);
    if (number === null) {
      throw new Error(`Capítulo inválido. ${book.name} tem ${book.chapters} capítulo(s).`);
    }
    const chapter = await bibleApi.getChapter(version, abbrev, number);
    return { book, chapter };
  });

  const title =
    data.status === 'success' ? formatReference(data.data.book.name, data.data.chapter.number) : 'Leitura';

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title, headerRight: () => <ThemeToggle /> }} />

      <View style={[styles.toolbar, { borderColor: theme.border }]}>
        <VersionPicker compact />
        <View style={styles.fontControls}>
          <Button
            label="A-"
            variant="secondary"
            accessibilityLabel="Diminuir o tamanho da letra"
            disabled={fontIndex === 0}
            onPress={() => changeFont(-1)}
            style={styles.fontButton}
          />
          <Button
            label="Padrão"
            variant="secondary"
            accessibilityLabel="Tamanho padrão da letra"
            onPress={() => changeFont(0)}
            style={styles.fontButton}
          />
          <Button
            label="A+"
            variant="secondary"
            accessibilityLabel="Aumentar o tamanho da letra"
            onPress={() => changeFont(1)}
            style={styles.fontButton}
          />
        </View>
      </View>

      {data.status === 'loading' && <StateView kind="loading" message="Carregando o capítulo…" />}
      {data.status === 'error' && <StateView kind="error" message={data.error.message} onRetry={data.retry} />}
      {data.status === 'success' && data.data.chapter.verses.length === 0 && (
        <StateView kind="empty" message="Este capítulo não tem versículos nesta versão." />
      )}
      {data.status === 'success' && data.data.chapter.verses.length > 0 && (
        <PagedChapter
          key={`${data.data.book.abbrev}-${data.data.chapter.number}-${version}`}
          chapter={data.data.chapter}
          totalChapters={data.data.book.chapters}
          fontScale={fontScale}
          targetVerse={targetVerse}
          startVerse={startVerse}
          openAtLastPage={openAtLastPage}
          onVerseChange={(verse) => setReading({ key: chapterKey, verse })}
          onNavigateChapter={(chapter, options) =>
            router.replace(readHref({ abbrev: data.data.book.abbrev, chapter }, { lastPage: options.lastPage }))
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fontControls: { flexDirection: 'row', gap: Spacing.two },
  fontButton: { minHeight: 40, paddingHorizontal: Spacing.three },
});
