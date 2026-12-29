import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth';
import { useTheme } from '@/hooks/use-theme';
import type { AuthMode } from '@/lib/auth';

import { Button } from './button';
import { ThemedText } from './themed-text';

/**
 * Entrar / Criar conta (e-mail e senha), "Esqueci minha senha" e, só na web, "Continuar com o Google".
 * Vive na página de Conta (aba e rota `/login`), nunca dentro do estudo: ler a Bíblia nunca pede conta.
 * `onSignedIn` é chamado quando entrar ou criar a conta dá certo (não no "Esqueci minha senha").
 */
export function AuthForm({ reason, onSignedIn }: { reason?: string; onSignedIn?: () => void }) {
  const theme = useTheme();
  const { available, googleAvailable, actions } = useAuth();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!available) {
    return (
      <View style={styles.box} accessibilityLiveRegion="polite">
        <ThemedText type="smallBold">O login ainda não está ativo nesta versão do app.</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          A leitura da Bíblia continua normalmente.
        </ThemedText>
      </View>
    );
  }

  const run = async (action: () => Promise<{ ok: boolean; message?: string }>, entersAccount = false) => {
    setBusy(true);
    setError(null);
    setInfo(null);
    const result = await action();
    setBusy(false);
    if (!result.ok) setError(result.message ?? null);
    else if (result.message) setInfo(result.message);
    if (result.ok && entersAccount) onSignedIn?.();
  };

  const input = [styles.input, { borderColor: theme.border, backgroundColor: theme.backgroundElement, color: theme.text }];
  const signup = mode === 'signup';

  return (
    <View style={styles.box}>
      <ThemedText type="heading">{reason ?? (signup ? 'Criar conta' : 'Entrar na conta')}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        É grátis e serve só para controlar o limite diário do assistente de estudo. Ler a Bíblia continua sem conta.
      </ThemedText>

      <TextInput
        style={input}
        value={email}
        onChangeText={setEmail}
        placeholder="E-mail"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="E-mail"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        editable={!busy}
      />
      <TextInput
        style={input}
        value={password}
        onChangeText={setPassword}
        placeholder={signup ? 'Senha (mínimo 6 caracteres)' : 'Senha'}
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Senha"
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={signup ? 'new-password' : 'current-password'}
        textContentType={signup ? 'newPassword' : 'password'}
        editable={!busy}
        onSubmitEditing={() => run(() => actions.submit(mode, email, password), true)}
      />

      {error && (
        <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite" selectable>
          {error}
        </ThemedText>
      )}
      {info && (
        <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
          {info}
        </ThemedText>
      )}

      <Button
        label={busy ? 'Aguarde…' : signup ? 'Criar conta' : 'Entrar'}
        disabled={busy}
        onPress={() => run(() => actions.submit(mode, email, password), true)}
      />
      {googleAvailable && (
        <Button label="Continuar com o Google" variant="secondary" disabled={busy} onPress={() => run(() => actions.google(), true)} />
      )}
      <View style={styles.links}>
        <Button
          label={signup ? 'Já tenho conta' : 'Criar conta'}
          variant="ghost"
          disabled={busy}
          onPress={() => {
            setMode(signup ? 'signin' : 'signup');
            setError(null);
            setInfo(null);
          }}
          style={styles.link}
        />
        {!signup && (
          <Button
            label="Esqueci minha senha"
            variant="ghost"
            disabled={busy}
            onPress={() => run(() => actions.resetPassword(email))}
            style={styles.link}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  input: {
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 16,
  },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  link: { paddingHorizontal: Spacing.two },
});
