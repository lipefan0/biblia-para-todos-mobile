import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth';
import { useTheme } from '@/hooks/use-theme';
import { loadQuota, quotaLabel, type StudyDeps } from '@/lib/study-flow';
import { createStudyApi } from '@/services/study-api';
import { studyCache } from '@/services/study-storage';
import type { StudyQuota } from '@/types/study';

import { AuthForm } from './auth-form';
import { Button } from './button';
import { ThemedText } from './themed-text';

/**
 * Conteúdo da página de Conta (aba "Conta" e rota `/login`).
 * Sem login: Entrar, Criar conta, Esqueci minha senha (e Google na web). Com login: e-mail da conta,
 * limite do dia e "Sair". Ler a Bíblia nunca passa por aqui.
 */
export function AccountPanel({ onSignedIn }: { onSignedIn?: () => void }) {
  const auth = useAuth();

  if (auth.loading) {
    return (
      <View style={styles.loading} accessibilityLabel="Verificando sua conta" accessibilityLiveRegion="polite">
        <ActivityIndicator />
      </View>
    );
  }

  if (!auth.user) return <AuthForm onSignedIn={onSignedIn} />;
  return <SignedIn email={auth.user.email} uid={auth.user.uid} />;
}

function SignedIn({ email, uid }: { email: string | null; uid: string }) {
  const theme = useTheme();
  const { actions, getIdToken } = useAuth();
  const [quota, setQuota] = useState<StudyQuota | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const deps = useMemo<StudyDeps>(
    () => ({ api: createStudyApi({ getIdToken }), cache: studyCache, isSignedIn: () => true }),
    // O ID Token muda com a pessoa logada (`uid`), não a cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [uid],
  );

  // "Restam X de 5 hoje": só informação; se falhar, a conta continua útil sem o resumo.
  useEffect(() => {
    let active = true;
    loadQuota(deps).then((outcome) => {
      if (active && outcome.kind === 'quota') setQuota(outcome.quota);
    });
    return () => {
      active = false;
    };
  }, [deps]);

  const signOut = async () => {
    setSigningOut(true);
    await actions.signOut();
    setSigningOut(false);
  };

  return (
    <View style={styles.root}>
      <ThemedText type="heading">Sua conta</ThemedText>

      <View style={[styles.card, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="caption" themeColor="textSecondary">
          Conectado como
        </ThemedText>
        <ThemedText selectable>{email ?? 'Conta sem e-mail'}</ThemedText>
      </View>

      <View style={[styles.card, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="caption" themeColor="textSecondary">
          Assistente de estudo
        </ThemedText>
        <ThemedText accessibilityLiveRegion="polite">{quota ? quotaLabel(quota) : 'Consultando seu limite de hoje…'}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          O limite renova todo dia. Ler a Bíblia não tem limite.
        </ThemedText>
      </View>

      <Button
        label={signingOut ? 'Saindo…' : 'Sair'}
        variant="secondary"
        disabled={signingOut}
        accessibilityLabel={`Sair da conta ${email ?? ''}`.trim()}
        onPress={signOut}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.three },
  loading: { paddingVertical: Spacing.five, alignItems: 'center' },
  card: {
    gap: Spacing.one,
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
});
