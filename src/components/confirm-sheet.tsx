import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { ThemedText } from './themed-text';

type ConfirmSheetProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Ação que apaga algo: o botão de confirmar fica vermelho. */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Pergunta "tem certeza?" antes de uma ação que não dá para desfazer. Funciona também na web. */
export function ConfirmSheet({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancelar',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmSheetProps) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onCancel}
      title={title}
      footer={
        <View style={styles.actions}>
          <Button label={cancelLabel} variant="secondary" onPress={onCancel} style={styles.action} />
          <Button
            label={confirmLabel}
            variant={destructive ? 'danger' : 'primary'}
            onPress={onConfirm}
            style={styles.action}
          />
        </View>
      }>
      <ThemedText themeColor="textSecondary">{message}</ThemedText>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: Spacing.two },
  action: { flex: 1 },
});
