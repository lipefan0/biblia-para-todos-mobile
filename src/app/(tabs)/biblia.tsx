import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { chaptersLabel, filterBooks, type TestamentFilter } from '@/lib/books';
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
  const [testament, setTestament] = useState<TestamentFilter>('all');
  const [query, setQuery] = useState('');

  return (
    <Screen>
      <View style={styles.header}>
        <ThemedText type="subtitle">Bíblia</ThemedText>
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
        <View style={styles.filters}>
          {FILTERS.map((f) => (
            <Chip key={f.value} label={f.label} selected={testament === f.value} onPress={() => setTestament(f.value)} />
          ))}
        </View>
      </View>

      {books.status === 'loading' && <StateView kind="loading" message="Carregando os livros…" />}
      {books.status === 'error' && <StateView kind="error" message={books.error.message} onRetry={books.retry} />}
      {books.status === 'success' && (
        <BookList books={filterBooks(books.data, testament, query)} />
      )}
    </Screen>
  );
}

function BookList({ books }: { books: ReturnType<typeof filterBooks> }) {
  const theme = useTheme();

  if (books.length === 0) {
    return <StateView kind="empty" message="Nenhum livro encontrado. Mude o filtro ou o nome buscado." />;
  }

  return (
    <FlatList
      data={books}
      keyExtractor={(book) => book.abbrev}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.list}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, ${chaptersLabel(item.chapters)}`}
          onPress={() => router.push(bookHref(item.abbrev))}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            pressed && styles.pressed,
          ]}>
          <View style={styles.rowText}>
            <ThemedText type="smallBold">{item.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {item.testament === 'VT' ? 'Antigo Testamento' : 'Novo Testamento'} · {chaptersLabel(item.chapters)}
            </ThemedText>
          </View>
          <ThemedText themeColor="textSecondary">›</ThemedText>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  header: { padding: Spacing.three, gap: Spacing.two },
  input: {
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 16,
  },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.four, gap: Spacing.two },
  row: {
    minHeight: 56,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.three,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowText: { flex: 1 },
  pressed: { opacity: 0.75 },
});
