import { StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { parseRichText, type Span } from '@/lib/rich-text';

import { ThemedText } from './themed-text';

function Spans({ spans }: { spans: Span[] }) {
  return (
    <>
      {spans.map((span, index) => (
        <Text key={index} style={span.bold ? styles.bold : undefined}>
          {span.text}
        </Text>
      ))}
    </>
  );
}

/** Mostra a resposta da IA: parágrafos, listas e **negrito**. */
export function RichText({ text }: { text: string }) {
  const blocks = parseRichText(text);
  return (
    <View style={styles.root}>
      {blocks.map((block, index) =>
        block.kind === 'bullet' ? (
          <View key={index} style={styles.bullet}>
            <ThemedText style={styles.marker}>{block.marker}</ThemedText>
            <ThemedText style={styles.bulletText} selectable>
              <Spans spans={block.spans} />
            </ThemedText>
          </View>
        ) : (
          <ThemedText key={index} selectable>
            <Spans spans={block.spans} />
          </ThemedText>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.two },
  bold: { fontWeight: '700' },
  bullet: { flexDirection: 'row', gap: Spacing.two, paddingRight: Spacing.two },
  marker: { minWidth: 20 },
  bulletText: { flex: 1 },
});
