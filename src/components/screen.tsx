import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { MaxContentWidth } from '@/constants/theme';

import { ThemedView } from './themed-view';

/** Fundo do tema, área segura e largura máxima (telas largas na web). */
export function Screen({ children, edges = ['top', 'left', 'right'] }: { children: ReactNode; edges?: Edge[] }) {
  return (
    <ThemedView style={styles.root}>
      <SafeAreaView edges={edges} style={styles.safe}>
        {children}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
});
