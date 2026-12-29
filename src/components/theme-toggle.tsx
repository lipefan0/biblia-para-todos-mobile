import { Pressable, StyleSheet } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useThemePreference } from '@/contexts/theme-preference';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

/** Troca claro/escuro com um toque. Mostra a ação (☾ Escuro no tema claro, ☀ Claro no escuro). */
export function ThemeToggle() {
  const theme = useTheme();
  const { scheme, toggle } = useThemePreference();
  const next = scheme === 'dark' ? 'claro' : 'escuro';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Mudar para o tema ${next}`}
      onPress={toggle}
      hitSlop={8}
      style={({ pressed }) => [
        styles.toggle,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="smallBold" style={{ color: theme.accent }}>
        {scheme === 'dark' ? '☀' : '☾'}
      </ThemedText>
      <ThemedText type="smallBold">{scheme === 'dark' ? 'Claro' : 'Escuro'}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 36,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.75 },
});
