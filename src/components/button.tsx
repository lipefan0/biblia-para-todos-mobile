import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

type ButtonProps = {
  label: string;
  onPress: () => void;
  /** `primary` é a ação principal; `secondary` a de apoio; `ghost` a discreta (sem fundo); `danger` apaga algo. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', disabled, accessibilityLabel, style }: ButtonProps) {
  const theme = useTheme();
  const look = {
    primary: { backgroundColor: theme.accent, borderColor: theme.accent, color: theme.onAccent },
    danger: { backgroundColor: theme.danger, borderColor: theme.danger, color: theme.onAccent },
    secondary: { backgroundColor: theme.backgroundElement, borderColor: theme.border, color: theme.text },
    ghost: { backgroundColor: 'transparent', borderColor: 'transparent', color: theme.accent },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: look.backgroundColor, borderColor: look.borderColor },
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      <ThemedText type="smallBold" style={{ color: look.color }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.4 },
});
