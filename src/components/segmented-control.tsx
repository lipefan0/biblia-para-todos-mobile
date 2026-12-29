import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

type SegmentedControlProps<T extends string> = {
  options: readonly { value: T; label: string; accessibilityLabel?: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Nome do grupo para o leitor de tela, ex.: "Modo de leitura". */
  accessibilityLabel: string;
  /** `sm` para quando o seletor aparece dentro de um cartão. */
  size?: 'md' | 'sm';
  style?: StyleProp<ViewStyle>;
};

/** Seletor de uma opção entre poucas, em cápsula: a escolhida "sobe" como uma folha sobre a bandeja. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  size = 'md',
  style,
}: SegmentedControlProps<T>) {
  const theme = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, { backgroundColor: theme.backgroundSelected }, style]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              size === 'sm' && styles.segmentSmall,
              selected && { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              pressed && !selected && styles.pressed,
            ]}>
            <ThemedText
              type="smallBold"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={{ color: selected ? theme.accent : theme.textSecondary }}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: Spacing.one,
    gap: Spacing.one,
    borderRadius: Radius.pill,
  },
  segment: {
    flex: 1,
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSmall: { minHeight: 36 },
  pressed: { opacity: 0.7 },
});
