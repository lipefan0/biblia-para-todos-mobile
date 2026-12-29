import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { VersionPicker } from '@/components/version-picker';
import { Spacing } from '@/constants/theme';
import { useReaderSettings } from '@/contexts/reader-settings';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { findBook, formatReference } from '@/lib/books';
import { nextChapter, parseChapterParam, parseVerseParam, previousChapter } from '@/lib/chapters';
import { readHref } from '@/lib/routes';
import { bibleApi } from '@/services/bible-api';
import type { Book, Chapter, Verse } from '@/types/bible';

type Loaded = { book: Book; chapter: Chapter };

export default function ReadScreen() {
  const theme = useTheme();
  const { version, fontScale, fontIndex, changeFont } = useReaderSettings();
  const params = useLocalSearchParams<{ abbrev: string; chapter: string; verse?: string }>();
  const abbrev = params.abbrev;
  const verseToHighlight = parseVerseParam(params.verse);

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
      <Stack.Screen options={{ title }} />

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
      {data.status === 'success' && (
        <ChapterView
          key={`${data.data.book.abbrev}-${data.data.chapter.number}-${version}`}
          loaded={data.data}
          fontScale={fontScale}
          highlight={verseToHighlight}
        />
      )}
    </Screen>
  );
}

function ChapterView({ loaded, fontScale, highlight }: { loaded: Loaded; fontScale: number; highlight?: number }) {
  const theme = useTheme();
  const listRef = useRef<FlatList<Verse>>(null);
  const { book, chapter } = loaded;
  const total = book.chapters;
  const previous = previousChapter(chapter.number);
  const next = nextChapter(chapter.number, total);

  const highlightIndex = highlight === undefined ? -1 : chapter.verses.findIndex((v) => v.number === highlight);

  useEffect(() => {
    if (highlightIndex < 0) return;
    const timer = setTimeout(() => {
      listRef.current?.scrollToIndex({ index: highlightIndex, viewPosition: 0.2, animated: false });
    }, 150);
    return () => clearTimeout(timer);
  }, [highlightIndex]);

  const go = (target: number) => router.replace(readHref({ abbrev: book.abbrev, chapter: target }));

  if (chapter.verses.length === 0) {
    return <StateView kind="empty" message="Este capítulo não tem versículos nesta versão." />;
  }

  const fontSize = 18 * fontScale;

  return (
    <FlatList
      ref={listRef}
      data={chapter.verses}
      keyExtractor={(v) => String(v.number)}
      initialNumToRender={Math.max(10, highlightIndex + 6)}
      contentContainerStyle={styles.verses}
      onScrollToIndexFailed={({ averageItemLength, index }) => {
        listRef.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
      }}
      ListHeaderComponent={
        <ThemedText type="subtitle" style={styles.chapterTitle}>
          {formatReference(book.name, chapter.number)}
        </ThemedText>
      }
      renderItem={({ item }) => {
        const marked = item.number === highlight;
        return (
          <Text
            accessibilityLabel={`Versículo ${item.number}. ${item.text}`}
            style={[
              styles.verse,
              { color: theme.text, fontSize, lineHeight: fontSize * 1.55 },
              marked && { backgroundColor: theme.highlight },
            ]}>
            <Text style={{ color: theme.accent, fontSize: fontSize * 0.7, fontWeight: 700 }}>{item.number} </Text>
            {item.text.trim()}
          </Text>
        );
      }}
      ListFooterComponent={
        <View style={styles.pager}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.pagerLabel}>
            Capítulo {chapter.number} de {total}
          </ThemedText>
          <View style={styles.pagerButtons}>
            <Button
              label="‹ Capítulo anterior"
              variant="secondary"
              disabled={previous === null}
              onPress={() => previous !== null && go(previous)}
              style={styles.pagerButton}
            />
            <Button
              label="Próximo capítulo ›"
              disabled={next === null}
              onPress={() => next !== null && go(next)}
              style={styles.pagerButton}
            />
          </View>
        </View>
      }
    />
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
  verses: { padding: Spacing.three, paddingBottom: Spacing.five },
  chapterTitle: { marginBottom: Spacing.three },
  verse: { marginBottom: Spacing.two, borderRadius: Spacing.one, fontWeight: 400 },
  pager: { marginTop: Spacing.four, gap: Spacing.two },
  pagerLabel: { textAlign: 'center' },
  pagerButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  pagerButton: { flexGrow: 1 },
});
