import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { ModeHelpSheet } from '@/components/mode-help-sheet';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { Fonts, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useReadingModes } from '@/contexts/reading-modes';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { buildBibleRows, type BibleRow } from '@/lib/bible-list';
import { chaptersLabel, type TestamentFilter } from '@/lib/books';
import { MODE_INFO, MODE_OPTIONS, progressOfMode, type ReadingModeId } from '@/lib/reading-modes';
import { hasProgress } from '@/lib/reading-progress';
import { bookHref } from '@/lib/routes';
import { bibleApi } from '@/services/bible-api';

const FILTERS: { value: TestamentFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'VT', label: 'Antigo Testamento' },
  { value: 'NT', label: 'Novo Testamento' },
];

export default function BibleScreen() {
  const theme = useTheme();
  const books = useAsyncData('books', () => bibleApi.getBooks());
  const { activeMode, setActiveMode, progressOf, resetMode } = useReadingModes();
  const [testament, setTestament] = useState<TestamentFilter>('all');
  const [query, setQuery] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const progress = progressOf(activeMode);
  const summary = progressOfMode(progress.completedChapters, activeMode);
  const info = MODE_INFO[activeMode];

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <ThemedText type="subtitle" accessibilityRole="header">
            Bíblia
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Entender os modos de leitura"
            onPress={() => setHelpOpen(true)}
            style={({ pressed }) => [styles.help, { borderColor: theme.border }, pressed && styles.pressed]}>
            <ThemedText type="smallBold" themeColor="accent">
              ?
            </ThemedText>
          </Pressable>
        </View>

        <SegmentedControl
          accessibilityLabel="Modo de leitura"
          options={MODE_OPTIONS}
          value={activeMode}
          onChange={setActiveMode}
        />

        <View style={styles.summary}>
          <View style={styles.summaryRow}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.summaryText} selectable>
              {summary.done} de {summary.total} capítulos · {summary.percent}%
            </ThemedText>
            {hasProgress(progress) && (
              <Button
                label="Zerar progresso"
                accessibilityLabel={`Zerar o progresso do ${info.fullLabel}`}
                variant="ghost"
                onPress={() => setConfirmReset(true)}
                style={styles.reset}
              />
            )}
          </View>
          <ProgressBar percent={summary.percent} label={`Progresso do ${info.fullLabel}`} />
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar livro pelo nome"
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel="Buscar livro pelo nome"
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
        />
        {activeMode === 'normal' && (
          <View style={styles.filters}>
            {FILTERS.map((f) => (
              <Chip key={f.value} label={f.label} selected={testament === f.value} onPress={() => setTestament(f.value)} />
            ))}
          </View>
        )}
      </View>

      {books.status === 'loading' && <StateView kind="loading" message="Carregando os livros…" />}
      {books.status === 'error' && <StateView kind="error" message={books.error.message} onRetry={books.retry} />}
      {books.status === 'success' && (
        <BookList
          mode={activeMode}
          rows={buildBibleRows(activeMode, books.data, progress.completedChapters, { testament, query })}
        />
      )}

      <ModeHelpSheet visible={helpOpen} onClose={() => setHelpOpen(false)} />
      <ConfirmSheet
        visible={confirmReset}
        destructive
        title={`Zerar o ${info.fullLabel}?`}
        message={`Apaga os capítulos lidos e a posição só do ${info.fullLabel}. Os outros modos não mudam. Não dá para desfazer.`}
        confirmLabel="Zerar progresso"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetMode(activeMode);
          setConfirmReset(false);
        }}
      />
    </Screen>
  );
}

function BookList({ mode, rows }: { mode: ReadingModeId; rows: BibleRow[] }) {
  if (rows.length === 0) {
    return <StateView kind="empty" message="Nenhum livro encontrado. Mude o filtro ou o nome buscado." />;
  }

  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.list}
      renderItem={({ item }) =>
        item.kind === 'group' ? <GroupHeader row={item} /> : <BookRow row={item} mode={mode} />
      }
    />
  );
}

function GroupHeader({ row }: { row: Extract<BibleRow, { kind: 'group' }> }) {
  return (
    <View style={styles.group} accessibilityRole="header">
      <ThemedText type="caption" themeColor="textSecondary" style={styles.tabular}>
        {row.label} · {row.progress.booksDone} de {row.progress.booksTotal} livros
      </ThemedText>
      <ThemedText type="heading" style={styles.groupTitle}>
        {row.title}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {row.description}
      </ThemedText>
    </View>
  );
}

function BookRow({ row, mode }: { row: Extract<BibleRow, { kind: 'book' }>; mode: ReadingModeId }) {
  const theme = useTheme();
  const { book } = row;
  const detail = [
    mode === 'normal' ? (book.testament === 'VT' ? 'Antigo Testamento' : 'Novo Testamento') : null,
    chaptersLabel(book.chapters),
    row.read > 0 && !row.complete ? `${row.read} ${row.read === 1 ? 'lido' : 'lidos'}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        book.name,
        chaptersLabel(book.chapters),
        row.complete ? 'lido por inteiro' : row.read > 0 ? `${row.read} capítulos lidos` : null,
        row.next ? 'próximo livro do roteiro' : null,
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() => router.push(bookHref(book.abbrev, mode))}
      style={({ pressed }) => [
        styles.row,
        { borderColor: theme.border },
        row.next && { backgroundColor: theme.highlight },
        pressed && { backgroundColor: theme.backgroundSelected },
      ]}>
      <View style={styles.rowText}>
        <ThemedText type="smallBold">{book.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {detail}
        </ThemedText>
      </View>
      {row.next && (
        <ThemedText type="smallBold" themeColor="accent">
          Próximo
        </ThemedText>
      )}
      {row.complete ? (
        <ThemedText type="smallBold" themeColor="accent">
          ✓
        </ThemedText>
      ) : (
        <ThemedText themeColor="textSecondary">›</ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { padding: Spacing.three, gap: Spacing.three },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  help: {
    width: MinTouchTarget,
    height: MinTouchTarget,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summary: { gap: Spacing.two },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  summaryText: { flex: 1, fontVariant: ['tabular-nums'] },
  reset: { minHeight: 36, paddingHorizontal: Spacing.two },
  input: {
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 16,
  },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.four },
  group: { gap: Spacing.half, paddingTop: Spacing.four, paddingBottom: Spacing.two },
  groupTitle: { fontFamily: Fonts.serif },
  tabular: { fontVariant: ['tabular-nums'] },
  row: {
    minHeight: 56,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    gap: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowText: { flex: 1 },
  pressed: { opacity: 0.75 },
});
