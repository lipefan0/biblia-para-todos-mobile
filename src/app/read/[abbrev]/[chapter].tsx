import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { PagedChapter } from '@/components/paged-chapter';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { StudyFab } from '@/components/study-fab';
import { StudySheet } from '@/components/study-sheet';
import { ThemeToggle } from '@/components/theme-toggle';
import { ThemedText } from '@/components/themed-text';
import { VersionPicker } from '@/components/version-picker';
import { Spacing } from '@/constants/theme';
import { useReaderSettings } from '@/contexts/reader-settings';
import { useReadingModes } from '@/contexts/reading-modes';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { findBook, formatReference } from '@/lib/books';
import { versionLabel } from '@/lib/versions';
import { bookNameOf } from '@/lib/canon';
import { parseChapterParam, parseVerseParam } from '@/lib/chapters';
import { adjacentReference, edgeLabel, MODE_INFO, parseModeParam, positionLabel, type ReadingModeId } from '@/lib/reading-modes';
import { isLastPageParam, LOGIN_HREF, readHref } from '@/lib/routes';
import { fabReserve } from '@/lib/study-fab';
import { bibleApi } from '@/services/bible-api';
import type { Book, Chapter } from '@/types/bible';
import type { StudyRef } from '@/types/study';

type Loaded = { book: Book; books: Book[]; chapter: Chapter };

export default function ReadScreen() {
  const theme = useTheme();
  const { version, fontScale, fontIndex, changeFont } = useReaderSettings();
  const params = useLocalSearchParams<{ abbrev: string; chapter: string; verse?: string; pagina?: string; mode?: string }>();
  const abbrev = params.abbrev;
  const mode = parseModeParam(params.mode);
  const { recordPosition, isRead, setRead } = useReadingModes();
  const targetVerse = parseVerseParam(params.verse);
  const openAtLastPage = isLastPageParam(params.pagina);

  // Último versículo que o usuário lia neste capítulo: sobrevive à troca de versão.
  const chapterKey = `${abbrev}:${params.chapter}`;
  const [reading, setReading] = useState<{ key: string; verse: number } | null>(null);
  const startVerse = reading?.key === chapterKey ? reading.verse : targetVerse;
  // Assistente de estudo: aberto pelo toque num versículo ou pelo botão flutuante (versículo atual).
  const [study, setStudy] = useState<StudyRef | null>(null);
  const openStudy = (verse: number) => {
    if (data.status !== 'success') return;
    setStudy({ version, abbrev: data.data.book.abbrev, chapter: data.data.chapter.number, verse });
  };
  const currentVerse = reading?.key === chapterKey ? reading.verse : (targetVerse ?? 1);
  // "Entrar na conta": fecha a folha e abre `/login` por cima da leitura (que continua aqui, na mesma página).
  const goToLogin = () => {
    setStudy(null);
    // No iOS a folha leva um instante para sair; abrir a rota junto com ela pode ser ignorado.
    setTimeout(() => router.push(LOGIN_HREF), Platform.OS === 'ios' ? 400 : 0);
  };

  const data = useAsyncData<Loaded>(`read:${version}:${abbrev}:${params.chapter}`, async () => {
    const books = await bibleApi.getBooks();
    const book = findBook(books, abbrev);
    if (!book) throw new Error('Livro não encontrado.');
    const number = parseChapterParam(params.chapter, book.chapters);
    if (number === null) {
      throw new Error(`Capítulo inválido. ${book.name} tem ${book.chapters} capítulo(s).`);
    }
    const chapter = await bibleApi.getChapter(version, abbrev, number);
    return { book, books, chapter };
  });

  // Guarda onde o usuário está, só no modo em que ele lê.
  const savePosition = useEffectEvent((ref: { abbrev: string; chapter: number }) => recordPosition(mode, ref));
  const loadedBook = data.status === 'success' ? data.data.book.abbrev : null;
  const loadedChapter = data.status === 'success' ? data.data.chapter.number : null;
  useEffect(() => {
    if (loadedBook !== null && loadedChapter !== null) savePosition({ abbrev: loadedBook, chapter: loadedChapter });
  }, [loadedBook, loadedChapter, mode]);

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

      {data.status === 'success' && (
        <ModeRow
          label={positionLabel(mode, { abbrev: data.data.book.abbrev, chapter: data.data.chapter.number }, data.data.books)}
          read={isRead(mode, { abbrev: data.data.book.abbrev, chapter: data.data.chapter.number })}
          onToggle={(read) =>
            setRead(mode, { abbrev: data.data.book.abbrev, chapter: data.data.chapter.number }, read)
          }
          modeName={MODE_INFO[mode].fullLabel}
        />
      )}

      {data.status === 'loading' && <StateView kind="loading" message="Carregando o capítulo…" />}
      {data.status === 'error' && <StateView kind="error" message={data.error.message} onRetry={data.retry} />}
      {data.status === 'success' && data.data.chapter.verses.length === 0 && (
        <StateView kind="empty" message="Este capítulo não tem versículos nesta versão." />
      )}
      {data.status === 'success' && data.data.chapter.verses.length > 0 && (
        <ReaderPager data={data.data} mode={mode} version={version} fontScale={fontScale} targetVerse={targetVerse} startVerse={startVerse} openAtLastPage={openAtLastPage} onVerseChange={(verse) => setReading({ key: chapterKey, verse })} onStudyVerse={openStudy} onStudyFab={() => openStudy(currentVerse)} />
      )}

      <StudySheet
        visible={study !== null}
        onClose={() => setStudy(null)}
        passage={study}
        onLogin={goToLogin}
        label={
          study && data.status === 'success'
            ? `${formatReference(data.data.book.name, study.chapter, study.verse)} (${versionLabel(study.version)})`
            : ''
        }
      />
    </Screen>
  );
}

type PagerProps = {
  data: Loaded;
  mode: ReadingModeId;
  version: string;
  fontScale: number;
  targetVerse?: number;
  startVerse?: number;
  openAtLastPage: boolean;
  onVerseChange: (verse: number) => void;
  onStudyVerse: (verse: number) => void;
  /** Botão flutuante: estudar o versículo atual. */
  onStudyFab: () => void;
};

/** Leitor paginado; o capítulo anterior e o seguinte seguem a ordem do modo (inclusive entre livros). */
function ReaderPager({ data, mode, version, fontScale, targetVerse, startVerse, openAtLastPage, onVerseChange, onStudyVerse, onStudyFab }: PagerProps) {
  const { book, books, chapter } = data;
  const here = { abbrev: book.abbrev, chapter: chapter.number };
  const prev = adjacentReference(mode, here, 'prev');
  const next = adjacentReference(mode, here, 'next');
  const labelOf = (ref: { abbrev: string; chapter: number } | null) =>
    ref ? `${bookNameOf(ref.abbrev, books)} ${ref.chapter}` : undefined;

  return (
    <PagedChapter
      key={`${book.abbrev}-${chapter.number}-${version}-${mode}`}
      chapter={chapter}
      totalChapters={book.chapters}
      hasPrev={prev !== null}
      hasNext={next !== null}
      prevLabel={labelOf(prev)}
      nextLabel={labelOf(next)}
      startNote={edgeLabel(mode, 'start')}
      endNote={edgeLabel(mode, 'end')}
      fontScale={fontScale}
      targetVerse={targetVerse}
      startVerse={startVerse}
      openAtLastPage={openAtLastPage}
      onVerseChange={onVerseChange}
      onStudyVerse={onStudyVerse}
      overlay={<StudyFab onPress={onStudyFab} />}
      bottomReserve={fabReserve(Spacing.three)}
      onNavigate={(direction) => {
        const target = direction === 'prev' ? prev : next;
        if (target) router.replace(readHref(target, { lastPage: direction === 'prev', mode }));
      }}
    />
  );
}

function ModeRow({
  label,
  modeName,
  read,
  onToggle,
}: {
  label: string;
  modeName: string;
  read: boolean;
  onToggle: (read: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.modeRow, { borderColor: theme.border }]}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.modeLabel}>
        {label}
      </ThemedText>
      <Button
        label={read ? 'Lido ✓' : 'Marcar como lido'}
        variant="ghost"
        accessibilityLabel={read ? `Capítulo lido no ${modeName}. Desmarcar` : `Marcar capítulo como lido no ${modeName}`}
        onPress={() => onToggle(!read)}
        style={styles.readButton}
      />
    </View>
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
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modeLabel: { flex: 1 },
  readButton: { minHeight: 40, paddingHorizontal: Spacing.three },
  fontControls: { flexDirection: 'row', gap: Spacing.two },
  fontButton: { minHeight: 40, paddingHorizontal: Spacing.three },
});
