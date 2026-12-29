import { afterEach, describe, expect, it, vi } from 'vitest';

import { MAX_QUESTION_LENGTH, StudyApiError, createStudyApi, errorFromResponse, parseQuota } from './study-api';

const BASE = 'https://api.exemplo.test';
const REF = { version: 'nvi', abbrev: 'jo', chapter: 3, verse: 16 };
const QUOTA = { plan: 'free', used: 1, limit: 5, remaining: 4, resets_at: '2026-01-02T03:00:00Z' };

type Call = { url: string; init?: RequestInit };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function harness(responses: (Response | Error)[], getIdToken = async (_force?: boolean) => 'tok-1' as string | null) {
  const calls: Call[] = [];
  const queue = [...responses];
  const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const next = queue.shift();
    if (!next) throw new Error('sem resposta combinada');
    if (next instanceof Error) throw next;
    return next;
  });
  const api = createStudyApi({ baseUrl: BASE, fetchImpl, getIdToken, timeoutMs: 45_000 });
  return { api, calls, fetchImpl };
}

const headerOf = (call: Call, name: string) => (call.init?.headers as Record<string, string>)[name];

afterEach(() => {
  vi.useRealTimers();
});

describe('study-api: rotas e token', () => {
  it('quota: GET /api/study/quota com Authorization Bearer', async () => {
    const { api, calls } = harness([json(QUOTA)]);
    const quota = await api.getQuota();
    expect(quota).toEqual({ plan: 'free', used: 1, limit: 5, remaining: 4, resetsAt: '2026-01-02T03:00:00Z' });
    expect(calls[0].url).toBe(`${BASE}/api/study/quota`);
    expect(headerOf(calls[0], 'Authorization')).toBe('Bearer tok-1');
  });

  it('explain: GET com versão, livro, capítulo, versículo e ?mode=', async () => {
    const { api, calls } = harness([json({ text: ' **Olá** ', cached: false, quota: QUOTA }), json({ text: 'x', cached: true })]);
    const answer = await api.explain(REF, 'palavras');
    expect(answer).toEqual({
      text: '**Olá**',
      cached: false,
      quota: { plan: 'free', used: 1, limit: 5, remaining: 4, resetsAt: '2026-01-02T03:00:00Z' },
    });
    expect(calls[0].url).toBe(`${BASE}/api/study/explain/nvi/jo/3/16?mode=palavras`);
    await api.explain(REF, 'contexto');
    expect(calls[1].url).toBe(`${BASE}/api/study/explain/nvi/jo/3/16?mode=contexto`);
  });

  it('ask: POST /api/study/ask com JSON da passagem e da pergunta', async () => {
    const { api, calls } = harness([json({ text: 'Resposta', cached: false })]);
    await api.ask(REF, 'O que significa?');
    expect(calls[0].url).toBe(`${BASE}/api/study/ask`);
    expect(calls[0].init?.method).toBe('POST');
    expect(headerOf(calls[0], 'Content-Type')).toBe('application/json');
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ ...REF, question: 'O que significa?' });
    expect(MAX_QUESTION_LENGTH).toBe(280);
  });

  it('waitlist: POST /api/study/waitlist', async () => {
    const { api, calls } = harness([json({ waitlist_plus: true })]);
    await api.joinWaitlist();
    expect(calls[0].url).toBe(`${BASE}/api/study/waitlist`);
    expect(calls[0].init?.method).toBe('POST');
  });

  it('todas as chamadas vão só para /api/study/*', async () => {
    const { api, calls } = harness([json(QUOTA), json({ text: 'a', cached: false }), json({ text: 'b', cached: false }), json({})]);
    await api.getQuota();
    await api.explain(REF, 'palavras');
    await api.ask(REF, 'oi');
    await api.joinWaitlist();
    for (const call of calls) expect(new URL(call.url).pathname.startsWith('/api/study/')).toBe(true);
  });

  it('sem login: erro "auth" e nenhuma chamada de rede', async () => {
    const { api, fetchImpl } = harness([], async () => null);
    await expect(api.getQuota()).rejects.toMatchObject({ kind: 'auth' });
    await expect(api.explain(REF, 'palavras')).rejects.toMatchObject({ kind: 'auth' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('401: renova o token uma vez e repete a chamada', async () => {
    const getIdToken = vi.fn(async (force?: boolean) => (force ? 'tok-novo' : 'tok-velho'));
    const { api, calls } = harness([json({ error: 'invalid_token' }, 401), json(QUOTA)], getIdToken);
    await api.getQuota();
    expect(getIdToken).toHaveBeenNthCalledWith(1, false);
    expect(getIdToken).toHaveBeenNthCalledWith(2, true);
    expect(headerOf(calls[0], 'Authorization')).toBe('Bearer tok-velho');
    expect(headerOf(calls[1], 'Authorization')).toBe('Bearer tok-novo');
  });

  it('401 de novo depois de renovar: erro "auth", sem terceira tentativa', async () => {
    const { api, fetchImpl } = harness([json({ error: 'unauthorized' }, 401), json({ error: 'unauthorized' }, 401)]);
    await expect(api.getQuota()).rejects.toMatchObject({ kind: 'auth', status: 401 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe('study-api: erros', () => {
  it('429 daily_limit_reached vira "limit" com os números', async () => {
    const { api } = harness([json({ error: 'daily_limit_reached', used: 5, limit: 5, resets_at: '2026-01-02T03:00:00Z' }, 429)]);
    const error = await api.explain(REF, 'palavras').catch((e) => e);
    expect(error).toBeInstanceOf(StudyApiError);
    expect(error).toMatchObject({ kind: 'limit', status: 429, limit: { used: 5, limit: 5, resetsAt: '2026-01-02T03:00:00Z' } });
  });

  it.each([
    [429, { error: 'ai_busy' }, 'busy'],
    [404, { error: 'verse_not_found' }, 'not-found'],
    [400, { error: 'question_too_long', msg: 'Pergunta longa demais.' }, 'invalid'],
    [503, { error: 'study_capacity_reached' }, 'capacity'],
    [503, { error: 'ai_busy' }, 'unavailable'],
    [502, { error: 'ai_unavailable' }, 'unavailable'],
    [504, { error: 'ai_timeout' }, 'timeout'],
    [500, null, 'unavailable'],
  ])('HTTP %i %j vira "%s"', (status, body, kind) => {
    expect(errorFromResponse(status, body).kind).toBe(kind);
  });

  it('400 usa a mensagem do servidor', () => {
    expect(errorFromResponse(400, { error: 'question_too_long', msg: 'Pergunta longa demais.' }).message).toBe('Pergunta longa demais.');
  });

  it('falha de rede vira "network" (sem expor o erro técnico)', async () => {
    const { api } = harness([new TypeError('Network request failed')]);
    const error = await api.getQuota().catch((e) => e);
    expect(error).toMatchObject({ kind: 'network' });
    expect(error.message).not.toMatch(/Network request failed/);
  });

  it('resposta 200 sem texto vira "parse"', async () => {
    const { api } = harness([json({ cached: false })]);
    await expect(api.explain(REF, 'contexto')).rejects.toMatchObject({ kind: 'parse' });
  });

  it('timeout de 45 s vira "timeout"', async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('abort', 'AbortError')));
        }),
    );
    const api = createStudyApi({ baseUrl: BASE, fetchImpl, getIdToken: async () => 'tok' });
    const pending = api.explain(REF, 'palavras').catch((e) => e);
    await vi.advanceTimersByTimeAsync(44_999);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2);
    expect(await pending).toMatchObject({ kind: 'timeout' });
  });
});

describe('parseQuota', () => {
  it('rejeita o que não é cota', () => {
    expect(parseQuota(null)).toBeNull();
    expect(parseQuota({ used: 1 })).toBeNull();
  });
});
