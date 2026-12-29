/**
 * Cliente do assistente de estudo: `GET /api/study/quota`, `GET /api/study/explain/...`,
 * `POST /api/study/ask` e `POST /api/study/waitlist`.
 *
 * - É o ÚNICO lugar que manda `Authorization: Bearer <ID Token do Firebase>`; a leitura da Bíblia
 *   (`bible-api.ts`) nunca leva token.
 * - Timeout de 45 s por tentativa (o Render gratuito leva até ~30 s para acordar, e a IA mais alguns).
 * - Um 401 renova o token uma vez e repete a chamada.
 * - Todo erro vira `StudyApiError` com `kind` e mensagem em pt-BR; a leitura nunca depende disto.
 */
import { apiBaseUrl, resolveBaseUrl } from './bible-api';
import type { LimitInfo, StudyAnswer, StudyMode, StudyQuota, StudyRef } from '../types/study';

export const STUDY_TIMEOUT_MS = 45_000;
export const MAX_QUESTION_LENGTH = 280;

export type StudyErrorKind =
  | 'auth'
  | 'limit'
  | 'capacity'
  | 'busy'
  | 'unavailable'
  | 'network'
  | 'timeout'
  | 'not-found'
  | 'invalid'
  | 'parse';

export class StudyApiError extends Error {
  readonly kind: StudyErrorKind;
  readonly status?: number;
  /** Só no `kind: 'limit'`. */
  readonly limit?: LimitInfo;

  constructor(kind: StudyErrorKind, message: string, options: { status?: number; limit?: LimitInfo } = {}) {
    super(message);
    this.name = 'StudyApiError';
    this.kind = kind;
    this.status = options.status;
    this.limit = options.limit;
  }
}

/** Entrega o ID Token atual (`null` = sem login). `forceRefresh` pede um token novo. */
export type IdTokenGetter = (forceRefresh?: boolean) => Promise<string | null>;

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type StudyApiOptions = {
  baseUrl?: string;
  getIdToken: IdTokenGetter;
  timeoutMs?: number;
  fetchImpl?: FetchLike;
};

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function parseQuota(value: unknown): StudyQuota | null {
  if (!isObject(value)) return null;
  const used = toInt(value.used);
  const limit = toInt(value.limit);
  const remaining = toInt(value.remaining);
  if (used === null || limit === null || remaining === null) return null;
  return {
    plan: typeof value.plan === 'string' ? value.plan : 'free',
    used,
    limit,
    remaining,
    resetsAt: typeof value.resets_at === 'string' ? value.resets_at : '',
  };
}

function parseAnswer(value: unknown): StudyAnswer {
  if (!isObject(value) || typeof value.text !== 'string' || value.text.trim() === '') {
    throw new StudyApiError('parse', 'O assistente devolveu uma resposta inesperada. Tente de novo.');
  }
  return { text: value.text.trim(), cached: value.cached === true, quota: parseQuota(value.quota) };
}

/** Converte a resposta de erro da API (`{ error, msg, ... }`) em `StudyApiError`. */
export function errorFromResponse(status: number, body: unknown): StudyApiError {
  const code = isObject(body) && typeof body.error === 'string' ? body.error : '';
  const serverMessage = isObject(body) && typeof body.msg === 'string' ? body.msg : '';

  if (status === 401) {
    return new StudyApiError('auth', 'Sua sessão expirou. Entre de novo para usar o assistente.', { status });
  }
  if (status === 429) {
    if (code === 'daily_limit_reached') {
      const used = isObject(body) ? toInt(body.used) : null;
      const limit = isObject(body) ? toInt(body.limit) : null;
      const resetsAt = isObject(body) && typeof body.resets_at === 'string' ? body.resets_at : null;
      return new StudyApiError('limit', 'Você usou todas as perguntas de hoje.', {
        status,
        limit: { used: used ?? limit ?? 0, limit: limit ?? used ?? 0, resetsAt },
      });
    }
    return new StudyApiError('busy', 'Muitas consultas seguidas. Aguarde alguns segundos e tente de novo.', { status });
  }
  if (status === 404) {
    return new StudyApiError('not-found', 'Esse versículo não foi encontrado no assistente.', { status });
  }
  if (status === 400) {
    return new StudyApiError('invalid', serverMessage || 'Não foi possível enviar esse pedido. Confira o texto e tente de novo.', {
      status,
    });
  }
  if (status === 503 && code === 'study_capacity_reached') {
    return new StudyApiError('capacity', 'O assistente atingiu o limite de uso de hoje. Volte amanhã.', { status });
  }
  if (status === 504) {
    return new StudyApiError('timeout', 'O assistente demorou demais para responder. Tente de novo em instantes.', { status });
  }
  return new StudyApiError('unavailable', 'O assistente está indisponível agora. Tente de novo em alguns minutos.', { status });
}

export function createStudyApi(options: StudyApiOptions) {
  const prefix = `${apiBaseUrl(resolveBaseUrl(options.baseUrl))}/study`;
  const timeoutMs = options.timeoutMs ?? STUDY_TIMEOUT_MS;
  const fetchImpl: FetchLike = options.fetchImpl ?? ((input, init) => fetch(input, init));

  async function attempt(path: string, init: RequestInit | undefined, token: string): Promise<Response> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    try {
      return await fetchImpl(`${prefix}${path}`, {
        ...init,
        headers: {
          Accept: 'application/json',
          ...(init?.headers as Record<string, string> | undefined),
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });
    } catch {
      if (timedOut) {
        throw new StudyApiError(
          'timeout',
          `O assistente demorou mais de ${Math.round(timeoutMs / 1000)} segundos para responder. Tente de novo.`,
        );
      }
      throw new StudyApiError('network', 'Sem conexão com o assistente. Sua leitura continua normalmente; tente de novo mais tarde.');
    } finally {
      clearTimeout(timer);
    }
  }

  async function request(path: string, init?: RequestInit): Promise<unknown> {
    const noLogin = () => new StudyApiError('auth', 'Entre na sua conta para usar o assistente.');
    let token = await options.getIdToken(false);
    if (!token) throw noLogin();

    let response = await attempt(path, init, token);
    if (response.status === 401) {
      token = await options.getIdToken(true);
      if (!token) throw noLogin();
      response = await attempt(path, init, token);
    }

    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    if (!response.ok) throw errorFromResponse(response.status, body);
    return body;
  }

  function segment(value: string | number): string {
    return encodeURIComponent(String(value));
  }

  return {
    /** `GET /api/study/quota`. */
    async getQuota(): Promise<StudyQuota> {
      const quota = parseQuota(await request('/quota'));
      if (!quota) throw new StudyApiError('parse', 'O assistente devolveu uma resposta inesperada. Tente de novo.');
      return quota;
    },

    /** `GET /api/study/explain/:version/:abbrev/:chapter/:verse?mode=`. */
    async explain(ref: StudyRef, mode: StudyMode): Promise<StudyAnswer> {
      const path = `/explain/${segment(ref.version)}/${segment(ref.abbrev)}/${segment(ref.chapter)}/${segment(ref.verse)}?mode=${mode}`;
      return parseAnswer(await request(path));
    },

    /** `POST /api/study/ask` (pergunta livre, no máximo 280 caracteres). */
    async ask(ref: StudyRef, question: string): Promise<StudyAnswer> {
      return parseAnswer(
        await request('/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            version: ref.version,
            abbrev: ref.abbrev,
            chapter: ref.chapter,
            verse: ref.verse,
            question,
          }),
        }),
      );
    },

    /** `POST /api/study/waitlist`: interesse no plano com mais perguntas. Sem cobrança. */
    async joinWaitlist(): Promise<void> {
      await request('/waitlist', { method: 'POST' });
    },
  };
}

export type StudyApi = ReturnType<typeof createStudyApi>;
