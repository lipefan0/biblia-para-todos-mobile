import { router, Stack } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { AccountPanel } from '@/components/account-panel';
import { Screen } from '@/components/screen';
import { Spacing } from '@/constants/theme';

/**
 * Rota `/login`, aberta por cima da leitura (ex.: pelo convite do assistente). Ao entrar, volta para
 * onde a pessoa estava com `router.back()`, sem perder a página de leitura.
 */
export default function LoginScreen() {
  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/conta');
  };

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: 'Conta' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AccountPanel onSignedIn={leave} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.three, paddingBottom: Spacing.six },
});
