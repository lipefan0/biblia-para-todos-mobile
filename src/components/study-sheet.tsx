import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth';
import { useTheme } from '@/hooks/use-theme';
import { loadNoticeDismissed, saveNoticeDismissed } from '@/lib/study-cache';
import {
  MODE_TITLES,
  STUDY_DISCLAIMER,
  STUDY_LOGIN_INVITE,
  STUDY_PRIVACY_NOTICE,
  WAITLIST_CTA,
  WAITLIST_THANKS,
  ask,
  explain,
  failureHint,
  joinWaitlist,
  limitMessage,
  loadQuota,
  quotaAfterUse,
  quotaLabel,
  waitingMessage,
  type FailureReason,
  type StudyDeps,
  type StudyOutcome,
} from '@/lib/study-flow';
import { MAX_QUESTION_LENGTH, createStudyApi } from '@/services/study-api';
import { studyCache } from '@/services/study-storage';
import type { LimitInfo, StudyMode, StudyQuota, StudyRef } from '@/types/study';

import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { Chip } from './chip';
import { RichText } from './rich-text';
import { ThemedText } from './themed-text';

type Action = { type: 'explain'; mode: StudyMode } | { type: 'ask'; question: string };

type Result =
  | { kind: 'answer'; title: string; text: string; fromCache: boolean }
  | { kind: 'limit'; limit: LimitInfo | null }
  | { kind: 'error'; reason: FailureReason; message: string }
  /** Sem login (ou sessão vencida): convite para a página de Conta. */
  | { kind: 'login'; message?: string };

type Props = {
  visible: boolean;
  onClose: () => void;
  /** A passagem em estudo (`null` com a folha fechada). */
  passage: StudyRef | null;
  /** Ex.: "João 3:16 (NVI)". */
  label: string;
  /** "Entrar na conta": quem chama fecha a folha e abre `/login`. O login nunca fica dentro do estudo. */
  onLogin: () => void;
};

/**
 * Assistente de estudo do versículo: "Palavras da época", "Contexto histórico" e "Tirar uma dúvida".
 * Exige conta só aqui; a leitura nunca. Sem login, a folha só convida a entrar (a tela de login é a
 * rota `/login`). Qualquer falha fica dentro da folha e a leitura segue intacta.
 */
export function StudySheet({ visible, onClose, passage, label, onLogin }: Props) {
  return (
    <BottomSheet
      calm
      visible={visible && passage !== null}
      onClose={onClose}
      title={label}
      footer={<SheetFooter onClose={onClose} />}>
      {passage && <StudyContent passage={passage} onLogin={onLogin} />}
    </BottomSheet>
  );
}

function SheetFooter({ onClose }: { onClose: () => void }) {
  return (
    <View style={styles.footer}>
      <ThemedText type="caption" themeColor="textSecondary" style={styles.disclaimer}>
        {STUDY_DISCLAIMER}
      </ThemedText>
      <Button label="Fechar" variant="ghost" onPress={onClose} />
    </View>
  );
}

function StudyContent({ passage, onLogin }: { passage: StudyRef; onLogin: () => void }) {
  const theme = useTheme();
  const auth = useAuth();

  const [quota, setQuota] = useState<StudyQuota | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [question, setQuestion] = useState('');
  const [noticeVisible, setNoticeVisible] = useState(false);
  const [waitlist, setWaitlist] = useState<'idle' | 'sending' | 'joined' | string>('idle');

  const mounted = useRef(true);
  const requestId = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const { getIdToken } = auth;
  const uid = auth.user?.uid ?? null;
  const deps = useMemo<StudyDeps>(
    () => ({
      api: createStudyApi({ getIdToken }),
      cache: studyCache,
      isSignedIn: () => uid !== null,
    }),
    [uid, getIdToken],
  );

  // Aviso do primeiro uso (some depois de "Entendi").
  useEffect(() => {
    let active = true;
    loadNoticeDismissed(AsyncStorage).then((dismissed) => {
      if (active && !dismissed) setNoticeVisible(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // "Restam X de 5 hoje": ao abrir (e quando a pessoa acabar de entrar).
  useEffect(() => {
    if (!uid) return;
    let active = true;
    loadQuota(deps).then((outcome) => {
      if (active && outcome.kind === 'quota') setQuota(outcome.quota);
    });
    return () => {
      active = false;
    };
  }, [uid, deps]);

  // Contador de espera ("Conectando ao assistente…").
  useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Date.now() - started), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  const apply = (action: Action, outcome: StudyOutcome) => {
    if (outcome.kind === 'answer') {
      setResult({
        kind: 'answer',
        title: action.type === 'explain' ? MODE_TITLES[action.mode] : 'Sua dúvida',
        text: outcome.text,
        fromCache: outcome.source === 'cache',
      });
      if (outcome.quota) setQuota(outcome.quota);
      else if (outcome.source === 'network') setQuota((current) => quotaAfterUse(current));
      if (action.type === 'ask') setQuestion('');
      return;
    }
    if (outcome.kind === 'needs-login') {
      setResult({ kind: 'login', message: outcome.message });
      return;
    }
    if (outcome.kind === 'limit') {
      setResult({ kind: 'limit', limit: outcome.limit });
      if (outcome.limit) {
        setQuota({
          plan: 'free',
          used: outcome.limit.used,
          limit: outcome.limit.limit,
          remaining: 0,
          resetsAt: outcome.limit.resetsAt ?? '',
        });
      }
      return;
    }
    setResult({ kind: 'error', reason: outcome.reason, message: outcome.message });
  };

  const run = async (action: Action) => {
    const id = ++requestId.current;
    setBusy(true);
    setElapsed(0);
    setResult(null);
    setWaitlist('idle');
    const outcome =
      action.type === 'explain' ? await explain(deps, passage, action.mode) : await ask(deps, passage, action.question);
    if (!mounted.current || id !== requestId.current) return;
    setBusy(false);
    apply(action, outcome);
  };

  const join = async () => {
    setWaitlist('sending');
    const outcome = await joinWaitlist(deps);
    if (!mounted.current) return;
    if (outcome.kind === 'joined') setWaitlist('joined');
    else if (outcome.kind === 'needs-login') setWaitlist('Entre na sua conta para entrar na lista.');
    else setWaitlist(outcome.message);
  };

  const trimmed = question.trim();
  const canAsk = trimmed.length > 0 && !busy;
  const signedIn = auth.user !== null;
  // Sem login e sem resposta na tela: só o convite (a conta mora na aba Conta, não aqui).
  const showInvite = result?.kind === 'login' || (!signedIn && !auth.loading && !busy && result === null);
  const inviteBody = result?.kind === 'login' && result.message ? result.message : STUDY_LOGIN_INVITE.body;
  const card = [styles.card, { backgroundColor: theme.backgroundSelected }];

  return (
    <View style={styles.root}>
      {noticeVisible && (
        <View style={card}>
          <ThemedText type="small">{STUDY_PRIVACY_NOTICE}</ThemedText>
          <Button
            label="Entendi"
            variant="secondary"
            onPress={() => {
              setNoticeVisible(false);
              void saveNoticeDismissed(AsyncStorage);
            }}
            style={styles.noticeButton}
          />
        </View>
      )}

      {signedIn && (
        <ThemedText type="caption" themeColor="textSecondary" accessibilityLiveRegion="polite">
          {quota ? quotaLabel(quota) : 'Consultando seu limite de hoje…'}
        </ThemedText>
      )}

      <View style={styles.chips}>
        {(['palavras', 'contexto'] as const).map((mode) => (
          <Chip
            key={mode}
            tone="soft"
            label={MODE_TITLES[mode]}
            onPress={() => (busy ? undefined : void run({ type: 'explain', mode }))}
          />
        ))}
      </View>

      {signedIn && (
        <View style={styles.ask}>
          <ThemedText type="small" themeColor="textSecondary">
            Tirar uma dúvida
          </ThemedText>
          <TextInput
            style={[styles.input, { backgroundColor: theme.backgroundSelected, color: theme.text }]}
            value={question}
            onChangeText={setQuestion}
            maxLength={MAX_QUESTION_LENGTH}
            multiline
            placeholder="Escreva sua pergunta sobre este versículo"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Tirar uma dúvida sobre este versículo"
            editable={!busy}
          />
          <View style={styles.askRow}>
            <ThemedText type="caption" themeColor="textSecondary">
              {question.length}/{MAX_QUESTION_LENGTH}
            </ThemedText>
            <Button
              label="Perguntar"
              variant="secondary"
              disabled={!canAsk}
              onPress={() => void run({ type: 'ask', question: trimmed })}
            />
          </View>
        </View>
      )}

      {busy && (
        <View style={styles.waiting} accessibilityLiveRegion="polite">
          <ActivityIndicator color={theme.accent} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.waitingText}>
            {waitingMessage(elapsed)}
          </ThemedText>
        </View>
      )}

      {showInvite && (
        <View style={card} accessibilityLiveRegion="polite">
          <ThemedText type="smallBold">{STUDY_LOGIN_INVITE.title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {auth.available ? inviteBody : STUDY_LOGIN_INVITE.unavailableBody}
          </ThemedText>
          {auth.available && <Button label={STUDY_LOGIN_INVITE.cta} onPress={onLogin} />}
        </View>
      )}

      {result?.kind === 'answer' && (
        <View style={styles.answer}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {result.title}
          </ThemedText>
          <RichText text={result.text} />
          {result.fromCache && (
            <ThemedText type="caption" themeColor="textSecondary">
              Já estava salvo no aparelho: não gastou seu limite de hoje.
            </ThemedText>
          )}
        </View>
      )}

      {result?.kind === 'limit' && (
        <View style={card} accessibilityLiveRegion="polite">
          <ThemedText type="smallBold">{limitMessage(result.limit)}</ThemedText>
          {waitlist === 'joined' ? (
            <ThemedText type="small" themeColor="textSecondary">
              {WAITLIST_THANKS}
            </ThemedText>
          ) : (
            <>
              <Button
                label={waitlist === 'sending' ? 'Enviando…' : WAITLIST_CTA}
                variant="secondary"
                disabled={waitlist === 'sending'}
                onPress={join}
              />
              {waitlist !== 'idle' && waitlist !== 'sending' && (
                <ThemedText type="small" themeColor="danger">
                  {waitlist}
                </ThemedText>
              )}
            </>
          )}
        </View>
      )}

      {result?.kind === 'error' && (
        <View style={card} accessibilityLiveRegion="polite">
          <ThemedText type="smallBold" themeColor="danger" selectable>
            {result.message}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {failureHint(result.reason)}
          </ThemedText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.four },
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, borderCurve: 'continuous' },
  noticeButton: { alignSelf: 'flex-start' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  ask: { gap: Spacing.two },
  input: {
    minHeight: MinTouchTarget * 1.5,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    fontSize: 16,
    textAlignVertical: 'top',
  },
  askRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  waitingText: { flex: 1 },
  answer: { gap: Spacing.two },
  footer: { gap: Spacing.one },
  disclaimer: { textAlign: 'center' },
});
