import { Pressable, StyleSheet } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { FAB_BACKGROUND_ALPHA, FAB_HIT_SLOP, FAB_OFFSET, FAB_SIZE } from '@/lib/study-fab';

import { ThemedText } from './themed-text';

/**
 * Botão flutuante e discreto do assistente de estudo, no canto inferior direito da leitura.
 * Superfície quase opaca do tema, borda e sombra leves; o ícone usa a cor de destaque (contraste AA).
 * Fica dentro da área do leitor, acima do rodapé de páginas, e a página reserva o espaço dele.
 */
export function StudyFab({ onPress }: { onPress: () => void }) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Estudar o versículo atual com o assistente"
      onPress={onPress}
      hitSlop={FAB_HIT_SLOP}
      style={({ pressed }) => [
        styles.fab,
        { backgroundColor: `${theme.backgroundElement}${FAB_BACKGROUND_ALPHA}`, borderColor: theme.border },
        pressed && styles.pressed,
      ]}>
      <ThemedText style={[styles.icon, { color: theme.accent }]} accessible={false}>
        ✦
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: FAB_OFFSET,
    bottom: FAB_OFFSET,
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.18)',
  },
  pressed: { opacity: 0.75 },
  icon: { fontSize: 18, lineHeight: 22, fontWeight: 600 },
});
