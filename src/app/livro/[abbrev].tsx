import { router, Stack, useLocalSearchParams } from 'expo-router';
import { FlatList, Pressable, StyleSheet } from 'react-native';

import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { chaptersLabel, findBook } from '@/lib/books';
import { chapterNumbers } from '@/lib/chapters';
import { readHref } from '@/lib/routes';
import { bibleApi } from '@/services/bible-api';

export default function BookScreen() {
  const theme = useTheme();
  const { abbrev } = useLocalSearchParams<{ abbrev: string }>();
  const book = useAsyncData(`book:${abbrev}`, async () => {
    const found = findBook(await bibleApi.getBooks(), abbrev);
    if (!found) throw new Error('Livro não encontrado.');
    return found;
  });

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: book.status === 'success' ? book.data.name : 'Capítulos' }} />
      {book.status === 'loading' && <StateView kind="loading" message="Carregando o livro…" />}
      {book.status === 'error' && <StateView kind="error" message={book.error.message} onRetry={book.retry} />}
      {book.status === 'success' && (
        <FlatList
          data={chapterNumbers(book.data.chapters)}
          keyExtractor={(n) => String(n)}
          numColumns={5}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.columns}
          ListHeaderComponent={
            <ThemedText themeColor="textSecondary" style={styles.intro}>
              {book.data.name} · {chaptersLabel(book.data.chapters)}. Escolha um capítulo.
            </ThemedText>
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${book.data.name}, capítulo ${item}`}
              onPress={() => router.push(readHref({ abbrev: book.data.abbrev, chapter: item }))}
              style={({ pressed }) => [
                styles.cell,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="smallBold">{item}</ThemedText>
            </Pressable>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { padding: Spacing.three, gap: Spacing.two },
  columns: { gap: Spacing.two },
  intro: { marginBottom: Spacing.two },
  cell: {
    flex: 1,
    maxWidth: '19%',
    minHeight: 48,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.75 },
});
