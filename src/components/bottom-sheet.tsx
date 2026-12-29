import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Radius, Scrim, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { ThemedText } from './themed-text';

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Rodapé fixo (botões). Sem ele, a folha termina com "Fechar". */
  footer?: ReactNode;
  /** Visual mais calmo: título discreto (referência), mais respiro entre os blocos. */
  calm?: boolean;
};

/**
 * Folha que sobe da base da tela (versão da Bíblia, ajuda dos modos, confirmações). Fechar:
 * botão, toque fora ou voltar do Android. Feita com `Modal` do React Native, que roda igual no
 * Android, no iOS e na web (o `BottomSheet` do `@expo/ui` não tem equivalente estável na web).
 */
export function BottomSheet({ visible, onClose, title, children, footer, calm = false }: BottomSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.backdrop, { backgroundColor: Scrim }]}>
        {/* Área escura acima da folha: tocar fecha. O leitor de tela usa o botão "Fechar" da folha. */}
        <Pressable
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={styles.dismiss}
          onPress={onClose}
        />
        <View
          style={[
            styles.sheet,
            calm && styles.sheetCalm,
            { backgroundColor: theme.background, borderColor: theme.border, paddingBottom: Spacing.three + insets.bottom },
          ]}>
          <View style={[styles.handle, { backgroundColor: theme.border }]} />
          <ThemedText
            type={calm ? 'smallBold' : 'heading'}
            themeColor={calm ? 'textSecondary' : undefined}
            accessibilityRole="header">
            {title}
          </ThemedText>
          <ScrollView contentContainerStyle={[styles.body, calm && styles.bodyCalm]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ?? <Button label="Fechar" variant="secondary" onPress={onClose} />}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  dismiss: { flex: 1 },
  sheet: {
    maxHeight: '85%',
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
  },
  sheetCalm: { paddingHorizontal: Spacing.four, paddingTop: Spacing.three, gap: Spacing.three },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: Radius.pill },
  body: { gap: Spacing.two, paddingBottom: Spacing.two },
  bodyCalm: { gap: Spacing.four, paddingBottom: Spacing.three },
});
