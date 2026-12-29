import { ScrollView, StyleSheet, View } from 'react-native';

import { AccountPanel } from '@/components/account-panel';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/** Aba "Conta": entrar, criar conta ou sair. É opcional: a leitura da Bíblia não depende dela. */
export default function AccountScreen() {
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <ThemedText type="subtitle">Conta</ThemedText>
        </View>
        <AccountPanel />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.six },
  header: { gap: Spacing.one },
});
