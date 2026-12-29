/**
 * Regras do assistente, sem React: o que fazer ao pedir uma explicação, fazer uma pergunta, ver a
 * cota ou entrar na lista de espera. A tela só mostra o resultado (`StudyOutcome`).
 *
 * - Sem login não há chamada de rede (e a cache local, se tiver a explicação, ainda vale).
 * - Explicação já vista: sai do cache do aparelho, sem chamada e sem gastar cota.
 * - Falha de rede, timeout, 5xx ou limite: viram um resultado, nunca uma exceção. A leitura não depende disto.
 */
import { StudyApiError, type StudyApi } from '../services/study-api';
import type { StudyCache } from './study-cache';
import type { LimitInfo, StudyMode, StudyQuota, StudyRef } from '../types/study';

export const DAILY_LIMIT_FALLBACK = 5;

export type StudyDeps = {
  api: Pick<StudyApi, 'getQuota' | 'explain' | 'ask' | 'joinWaitlist'>;
  cache: Pick<StudyCache, 'get' | 'put'>;
  /** Tem alguém logado agora? */
  isSignedIn: () => boolean;
};

export type FailureReason =
  | 'offline'
  | 'timeout'
  | 'busy'
  | 'capacity'
  | 'unavailable'
  | 'not-found'
  | 'invalid'
  | 'session'
  | 'other';

export type StudyOutcome =
  | { kind: 'answer'; text: string; source: 'cache' | 'network'; quota: StudyQuota | null }
  | { kind: 'needs-login'; message?: string }
  | { kind: 'limit'; limit: LimitInfo | null }
  | { kind: 'error'; reason: FailureReason; message: string };

export type QuotaOutcome =
  | { kind: 'quota'; quota: StudyQuota }
  | { kind: 'needs-login' }
  | { kind: 'error'; reason: FailureReason; message: string };

export type WaitlistOutcome =
  | { kind: 'joined' }
  | { kind: 'needs-login' }
  | { kind: 'error'; reason: FailureReason; message: string };

const REASONS: Record<StudyApiError['kind'], FailureReason> = {
  auth: 'session',
  limit: 'other',
  capacity: 'capacity',
  busy: 'busy',
  unavailable: 'unavailable',
  network: 'offline',
  timeout: 'timeout',
  'not-found': 'not-found',
  invalid: 'invalid',
  parse: 'unavailable',
};

function failure(error: unknown): { kind: 'error'; reason: FailureReason; message: string } {
  if (error instanceof StudyApiError) {
    return { kind: 'error', reason: REASONS[error.kind], message: error.message };
  }
  return { kind: 'error', reason: 'other', message: 'Não foi possível falar com o assistente. Sua leitura continua normalmente.' };
}

/** "Restam 3 de 5 hoje" / "Resta 1 de 5 hoje" / "Acabaram as perguntas de hoje (0 de 5)". */
export function quotaLabel(quota: Pick<StudyQuota, 'remaining' | 'limit'>): string {
  const remaining = Math.max(0, quota.remaining);
  if (remaining === 0) return `Você usou as ${quota.limit} perguntas de hoje`;
  return `${remaining === 1 ? 'Resta' : 'Restam'} ${remaining} de ${quota.limit} hoje`;
}

/** Cota local depois de um uso, para a tela não ficar desatualizada se a API não mandou o contador. */
export function quotaAfterUse(quota: StudyQuota | null): StudyQuota | null {
  if (!quota) return null;
  const used = Math.min(quota.limit, quota.used + 1);
  return { ...quota, used, remaining: Math.max(0, quota.limit - used) };
}

/** Pede a explicação (palavras ou contexto). */
export async function explain(deps: StudyDeps, ref: StudyRef, mode: StudyMode): Promise<StudyOutcome> {
  const saved = await deps.cache.get(ref, mode);
  if (saved !== null) return { kind: 'answer', text: saved, source: 'cache', quota: null };

  if (!deps.isSignedIn()) return { kind: 'needs-login' };

  try {
    const answer = await deps.api.explain(ref, mode);
    await deps.cache.put(ref, mode, answer.text);
    return { kind: 'answer', text: answer.text, source: 'network', quota: answer.quota };
  } catch (error) {
    return fromError(error);
  }
}

/** Pergunta livre (nunca vai para o cache do aparelho). */
export async function ask(deps: StudyDeps, ref: StudyRef, question: string): Promise<StudyOutcome> {
  if (!deps.isSignedIn()) return { kind: 'needs-login' };
  try {
    const answer = await deps.api.ask(ref, question.trim());
    return { kind: 'answer', text: answer.text, source: 'network', quota: answer.quota };
  } catch (error) {
    return fromError(error);
  }
}

function fromError(error: unknown): StudyOutcome {
  if (error instanceof StudyApiError) {
    if (error.kind === 'limit') return { kind: 'limit', limit: error.limit ?? null };
    if (error.kind === 'auth') return { kind: 'needs-login', message: error.message };
  }
  return failure(error);
}

export async function loadQuota(deps: StudyDeps): Promise<QuotaOutcome> {
  if (!deps.isSignedIn()) return { kind: 'needs-login' };
  try {
    return { kind: 'quota', quota: await deps.api.getQuota() };
  } catch (error) {
    if (error instanceof StudyApiError && error.kind === 'auth') return { kind: 'needs-login' };
    return failure(error);
  }
}

export async function joinWaitlist(deps: StudyDeps): Promise<WaitlistOutcome> {
  if (!deps.isSignedIn()) return { kind: 'needs-login' };
  try {
    await deps.api.joinWaitlist();
    return { kind: 'joined' };
  } catch (error) {
    if (error instanceof StudyApiError && error.kind === 'auth') return { kind: 'needs-login' };
    return failure(error);
  }
}

/** Mensagem de "conectando" enquanto espera (o Render gratuito pode estar acordando). */
export function waitingMessage(elapsedMs: number): string {
  if (elapsedMs < 4_000) return 'Conectando ao assistente...';
  if (elapsedMs < 15_000) return 'Conectando ao assistente... a primeira consulta do dia pode demorar um pouco.';
  return 'Ainda conectando... o servidor estava dormindo e já está acordando. Falta pouco.';
}

/** Texto do aviso de limite diário (5/5). */
export function limitMessage(limit: LimitInfo | null): string {
  const total = limit?.limit ?? DAILY_LIMIT_FALLBACK;
  return `Você usou as ${total} perguntas de hoje. Elas voltam amanhã, à meia-noite (horário de Brasília). Sua leitura continua normalmente.`;
}

export const WAITLIST_CTA = 'Quero saber quando o plano com mais perguntas sair';
export const WAITLIST_THANKS = 'Anotado! Avisaremos quando o plano com mais perguntas sair. Sem cobrança.';

/** Mensagem curta por motivo, para o leitor entender que só o assistente falhou. */
export function failureHint(reason: FailureReason): string {
  switch (reason) {
    case 'offline':
      return 'Você parece estar sem internet. A leitura da Bíblia continua normalmente.';
    case 'timeout':
    case 'unavailable':
    case 'busy':
      return 'A leitura da Bíblia continua normalmente. Tente o assistente de novo em alguns minutos.';
    case 'capacity':
      return 'A leitura da Bíblia continua normalmente.';
    default:
      return 'A leitura da Bíblia continua normalmente.';
  }
}

export const STUDY_DISCLAIMER =
  'Apoio de estudo gerado por IA. Não substitui a orientação de um pastor, padre ou teólogo.';
export const STUDY_PRIVACY_NOTICE =
  'Não inclua dados pessoais (nome, telefone, endereço, documentos) nas suas perguntas. Elas são enviadas a um serviço de IA para gerar a resposta.';

/** Convite mostrado na folha quando não há login: o login mora na aba Conta, não dentro do estudo. */
export const STUDY_LOGIN_INVITE = {
  title: 'O assistente gratuito usa uma conta',
  body: 'Entre para tirar até 5 dúvidas por dia. Ler a Bíblia continua sem conta.',
  cta: 'Entrar na conta',
  /** Build sem Firebase configurado: não há para onde entrar. */
  unavailableBody: 'O login ainda não está ativo nesta versão do app. A leitura da Bíblia continua normalmente.',
} as const;

export const MODE_TITLES: Record<StudyMode, string> = {
  palavras: 'Palavras da época',
  contexto: 'Contexto histórico',
};
