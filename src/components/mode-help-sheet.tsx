import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { MODE_INFO, READING_MODE_IDS } from '@/lib/reading-modes';

import { BottomSheet } from './bottom-sheet';
import { ThemedText } from './themed-text';

/** Explica os três modos de leitura. */
export function ModeHelpSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Modos de leitura">
      <ThemedText themeColor="textSecondary">
        Escolha a ordem em que quer ler. Os livros são os mesmos 66; muda só a sequência.
      </ThemedText>
      {READING_MODE_IDS.map((id) => (
        <View key={id} style={styles.mode}>
          <ThemedText type="smallBold">{MODE_INFO[id].label}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {MODE_INFO[id].summary} {MODE_INFO[id].help}
          </ThemedText>
        </View>
      ))}
      <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
        Cada modo guarda o seu próprio progresso: ler ou marcar um capítulo num modo não muda os outros. A Busca
        sempre abre os versículos no modo Padrão.
      </ThemedText>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  mode: { gap: Spacing.half, paddingVertical: Spacing.one },
  note: { marginTop: Spacing.two },
});
