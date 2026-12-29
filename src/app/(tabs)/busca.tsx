import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { VersionPicker } from '@/components/version-picker';
import { MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useReaderSettings } from '@/contexts/reader-settings';
import { useTheme } from '@/hooks/use-theme';
import { formatReference } from '@/lib/books';
import { readHref } from '@/lib/routes';
import { MIN_SEARCH_LENGTH, isSearchTermValid, normalizeSearchTerm, occurrenceLabel } from '@/lib/search';
import { bibleApi } from '@/services/bible-api';
import type { SearchResult } from '@/types/bible';

type SearchState =
  | { status: 'idle' }
  | { status: 'loading'; term: string }
  | { status: 'error'; term: string; message: string }
  | { status: 'success'; term: string; result: SearchResult };

export default function SearchScreen() {
  const theme = useTheme();
  const { version } = useReaderSettings();
  const [text, setText] = useState('');
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  const lastRequest = useRef(0);

  const valid = isSearchTermValid(text);

  const runSearch = (raw: string) => {
    if (!isSearchTermValid(raw)) return;
    const term = normalizeSearchTerm(raw);
    const request = ++lastRequest.current;
    setState({ status: 'loading', term });
    bibleApi.searchVerses(version, term).then(
      (result) => {
        if (request === lastRequest.current) setState({ status: 'success', term, result });
      },
      (error: unknown) => {
        if (request === lastRequest.current) {
          setState({
            status: 'error',
            term,
            message: error instanceof Error ? error.message : 'Não foi possível buscar agora.',
          });
        }
      },
    );
  };

  return (
    <Screen>
      <View style={styles.header}>
        <ThemedText type="subtitle">Busca</ThemedText>
        <VersionPicker />
        <View style={styles.inputRow}>
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => runSearch(text)}
            placeholder="Palavra ou expressão"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Termo da busca"
            returnKeyType="search"
            autoCorrect={false}
            clearButtonMode="while-editing"
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
          />
          <Button label="Buscar" disabled={!valid} onPress={() => runSearch(text)} />
        </View>
        {!valid && text.length > 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            Digite pelo menos {MIN_SEARCH_LENGTH} caracteres.
          </ThemedText>
        )}
      </View>

      {state.status === 'idle' && (
        <StateView kind="empty" message="Busque uma palavra para encontrar versículos na versão escolhida." />
      )}
      {state.status === 'loading' && <StateView kind="loading" message={`Buscando “${state.term}”…`} />}
      {state.status === 'error' && (
        <StateView kind="error" message={state.message} onRetry={() => runSearch(state.term)} />
      )}
      {state.status === 'success' && <Results term={state.term} result={state.result} />}
    </Screen>
  );
}

function Results({ term, result }: { term: string; result: SearchResult }) {
  const theme = useTheme();

  if (result.verses.length === 0) {
    return <StateView kind="empty" message={`Nenhum versículo encontrado para “${term}”.`} />;
  }

  return (
    <FlatList
      data={result.verses}
      keyExtractor={(hit) => `${hit.book.abbrev}-${hit.chapter}-${hit.number}`}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        <ThemedText type="smallBold" themeColor="textSecondary" accessibilityLiveRegion="polite">
          {occurrenceLabel(result.occurrence)} para “{term}”
        </ThemedText>
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${formatReference(item.book.name, item.chapter, item.number)}. Abrir capítulo.`}
          onPress={() => router.push(readHref({ abbrev: item.book.abbrev, chapter: item.chapter, verse: item.number }, { mode: 'normal' }))}
          style={({ pressed }) => [
            styles.hit,
            { borderColor: theme.border },
            pressed && { backgroundColor: theme.backgroundSelected },
          ]}>
          <ThemedText type="smallBold" themeColor="accent">
            {formatReference(item.book.name, item.chapter, item.number)}
          </ThemedText>
          <ThemedText>{item.text.trim()}</ThemedText>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  header: { padding: Spacing.three, gap: Spacing.two },
  inputRow: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center' },
  input: {
    flex: 1,
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 16,
  },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.four },
  hit: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.three,
    borderRadius: Radius.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.one,
  },
});
