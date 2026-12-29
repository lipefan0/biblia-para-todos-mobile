import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { ThemedText } from './themed-text';

type StateViewProps =
  | { kind: 'loading'; message?: string }
  | { kind: 'empty'; message: string }
  | { kind: 'error'; message: string; onRetry: () => void };

/** Carregando, vazio ou erro (com "Tentar novamente"). */
export function StateView(props: StateViewProps) {
  const theme = useTheme();

  return (
    <View style={styles.container} accessibilityLiveRegion="polite">
      {props.kind === 'loading' && <ActivityIndicator size="large" color={theme.accent} />}
      <ThemedText
        themeColor={props.kind === 'error' ? 'danger' : 'textSecondary'}
        style={styles.message}>
        {props.kind === 'loading' ? (props.message ?? 'Carregando…') : props.message}
      </ThemedText>
      {props.kind === 'error' && <Button label="Tentar novamente" onPress={props.onRetry} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  message: { textAlign: 'center' },
});
