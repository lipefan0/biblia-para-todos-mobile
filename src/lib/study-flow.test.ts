import { describe, expect, it, vi } from 'vitest';

import { createStudyApi } from '../services/study-api';
import { createStudyCache, type KeyValueStorage } from './study-cache';
import {
  STUDY_DISCLAIMER,
  STUDY_LOGIN_INVITE,
  STUDY_PRIVACY_NOTICE,
  WAITLIST_CTA,
  ask,
  explain,
  joinWaitlist,
  limitMessage,
  loadQuota,
  quotaAfterUse,
  quotaLabel,
  waitingMessage,
  type StudyDeps,
} from './study-flow';

const BASE = 'https://api.exemplo.test';
const REF = { version: 'nvi', abbrev: 'jo', chapter: 3, verse: 16 };

function memoryStorage(): KeyValueStorage {
  const data: Record<string, string> = {};
  return {
    getItem: async (key) => data[key] ?? null,
    setItem: async (key, value) => {
      data[key] = value;
    },
    removeItem: async (key) => {
      delete data[key];
    },
  };
}

const quotaJson = (used: number) => ({
  plan: 'free',
  used,
  limit: 5,
  remaining: 5 - used,
  resets_at: '2026-01-02T03:00:00Z',
});

type Call = { method: string; path: string; auth?: string };

/** Servidor de mentira: responde por rota e anota cada chamada. */
function fakeServer(handler: (call: Call, count: number) => Response | Error) {
  const calls: Call[] = [];
  const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
    const u = new URL(url);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const call: Call = { method: init?.method ?? 'GET', path: u.pathname + u.search, auth: headers.Authorization };
    calls.push(call);
    const result = handler(call, calls.length);
    if (result instanceof Error) throw result;
    return result;
  });
  return { calls, fetchImpl };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function setup(server: ReturnType<typeof fakeServer>, signedIn = true) {
  const state = { signedIn };
  const deps: StudyDeps = {
    api: createStudyApi({
      baseUrl: BASE,
      fetchImpl: server.fetchImpl,
      getIdToken: async () => (state.signedIn ? 'id-token-teste' : null),
    }),
    cache: createStudyCache(memoryStorage()),
    isSignedIn: () => state.signedIn,
  };
  return { deps, state };
}

describe('assistente de estudo: cenário completo (aceite b)', () => {
  it('sem login pede conta; com login mostra a cota; explica, pergunta e relê do cache sem nova chamada', async () => {
    let used = 0;
    const server = fakeServer((call) => {
      if (call.path === '/api/study/quota') return json(quotaJson(used));
      if (call.path.includes('/explain/')) {
        used += 1;
        return json({ text: `explicação ${call.path.slice(-9)}`, cached: false, quota: quotaJson(used) });
      }
      if (call.path === '/api/study/ask') {
        used += 1;
        return json({ text: 'resposta da dúvida', cached: false, quota: quotaJson(used) });
      }
      return json({ error: 'not_found' }, 404);
    });
    const { deps, state } = setup(server, false);

    // 1) sem login: pede conta e NÃO chama a API
    expect(await explain(deps, REF, 'palavras')).toEqual({ kind: 'needs-login' });
    expect(await ask(deps, REF, 'Quem é o mundo?')).toEqual({ kind: 'needs-login' });
    expect(await loadQuota(deps)).toEqual({ kind: 'needs-login' });
    expect(server.calls).toHaveLength(0);

    // 2) entrou: "Restam 5 de 5 hoje"
    state.signedIn = true;
    const first = await loadQuota(deps);
    expect(first.kind).toBe('quota');
    if (first.kind === 'quota') expect(quotaLabel(first.quota)).toBe('Restam 5 de 5 hoje');

    // 3) palavras da época e contexto histórico (cada um gasta 1)
    const palavras = await explain(deps, REF, 'palavras');
    expect(palavras).toMatchObject({ kind: 'answer', source: 'network' });
    if (palavras.kind === 'answer') expect(palavras.quota && quotaLabel(palavras.quota)).toBe('Restam 4 de 5 hoje');
    const contexto = await explain(deps, REF, 'contexto');
    expect(contexto).toMatchObject({ kind: 'answer', source: 'network' });
    expect(server.calls.map((c) => c.path)).toContain('/api/study/explain/nvi/jo/3/16?mode=palavras');
    expect(server.calls.map((c) => c.path)).toContain('/api/study/explain/nvi/jo/3/16?mode=contexto');

    // 4) pergunta livre
    const dúvida = await ask(deps, REF, '  O que significa "amou"?  ');
    expect(dúvida).toMatchObject({ kind: 'answer', text: 'resposta da dúvida', source: 'network' });

    // 5) reler: sai do cache do aparelho, sem nova chamada e sem gastar cota
    const before = server.calls.length;
    const again = await explain(deps, REF, 'palavras');
    expect(again).toMatchObject({ kind: 'answer', source: 'cache', text: palavras.kind === 'answer' ? palavras.text : '' });
    expect(await explain(deps, REF, 'contexto')).toMatchObject({ kind: 'answer', source: 'cache' });
    expect(server.calls).toHaveLength(before);
    expect(used).toBe(3);

    // 6) o token só vai para /api/study/*
    for (const call of server.calls) {
      expect(call.path.startsWith('/api/study/')).toBe(true);
      expect(call.auth).toBe('Bearer id-token-teste');
    }
  });

  it('a pergunta livre nunca vai para o cache do aparelho', async () => {
    const server = fakeServer(() => json({ text: 'resposta', cached: false }));
    const { deps } = setup(server);
    await ask(deps, REF, 'minha dúvida');
    await ask(deps, REF, 'minha dúvida');
    expect(server.calls).toHaveLength(2);
  });

  it('cache vale mesmo sem login (releitura grátis), mas explicação nova pede conta', async () => {
    const server = fakeServer(() => json({ text: 'guardada', cached: false, quota: quotaJson(1) }));
    const { deps, state } = setup(server);
    await explain(deps, REF, 'palavras');
    state.signedIn = false;
    expect(await explain(deps, REF, 'palavras')).toMatchObject({ kind: 'answer', source: 'cache' });
    expect(await explain(deps, REF, 'contexto')).toEqual({ kind: 'needs-login' });
    expect(server.calls).toHaveLength(1);
  });

  it('429 (5/5): avisa que renova amanhã e a lista de espera é um POST sem cobrança', async () => {
    const server = fakeServer((call) => {
      if (call.path === '/api/study/waitlist') return json({ waitlist_plus: true });
      return json({ error: 'daily_limit_reached', msg: 'x', used: 5, limit: 5, resets_at: '2026-01-02T03:00:00Z' }, 429);
    });
    const { deps } = setup(server);
    const outcome = await explain(deps, REF, 'palavras');
    expect(outcome).toEqual({ kind: 'limit', limit: { used: 5, limit: 5, resetsAt: '2026-01-02T03:00:00Z' } });
    if (outcome.kind === 'limit') {
      expect(limitMessage(outcome.limit)).toMatch(/usou as 5 perguntas de hoje/);
      expect(limitMessage(outcome.limit)).toMatch(/amanhã/);
    }
    expect(WAITLIST_CTA).toBe('Quero saber quando o plano com mais perguntas sair');
    expect(await joinWaitlist(deps)).toEqual({ kind: 'joined' });
    expect(server.calls.at(-1)).toMatchObject({ method: 'POST', path: '/api/study/waitlist' });
    // o limite não fica no cache: nada foi guardado
    expect(server.calls).toHaveLength(2);
  });

  it('lista de espera sem login pede conta; falha de rede vira erro, não exceção', async () => {
    const down = fakeServer(() => new TypeError('Network request failed'));
    const { deps, state } = setup(down);
    expect(await joinWaitlist(deps)).toMatchObject({ kind: 'error', reason: 'offline' });
    state.signedIn = false;
    expect(await joinWaitlist(deps)).toEqual({ kind: 'needs-login' });
  });

  it.each([
    ['sem internet', () => new TypeError('Network request failed'), 'offline'],
    ['IA ocupada (503)', () => json({ error: 'ai_busy' }, 503), 'unavailable'],
    ['erro do servidor (500)', () => json({ error: 'x' }, 500), 'unavailable'],
    ['IA lenta (504)', () => json({ error: 'ai_timeout' }, 504), 'timeout'],
    ['capacidade do dia (503)', () => json({ error: 'study_capacity_reached' }, 503), 'capacity'],
  ])('%s: vira erro com mensagem e a leitura nem é tocada', async (_name, make, reason) => {
    const server = fakeServer(() => make());
    const { deps } = setup(server);
    const outcome = await explain(deps, REF, 'contexto');
    expect(outcome).toMatchObject({ kind: 'error', reason });
    if (outcome.kind === 'error') expect(outcome.message.length).toBeGreaterThan(10);
    // erro não é guardado: tentar de novo chama a API outra vez
    await explain(deps, REF, 'contexto');
    expect(server.calls).toHaveLength(2);
  });

  it('401 que continua depois de renovar o token volta a pedir conta', async () => {
    const server = fakeServer(() => json({ error: 'invalid_token' }, 401));
    const { deps } = setup(server);
    expect(await explain(deps, REF, 'palavras')).toMatchObject({ kind: 'needs-login' });
  });
});

describe('textos e contadores', () => {
  it('"Restam X de 5 hoje" com singular e zero', () => {
    expect(quotaLabel({ remaining: 5, limit: 5 })).toBe('Restam 5 de 5 hoje');
    expect(quotaLabel({ remaining: 1, limit: 5 })).toBe('Resta 1 de 5 hoje');
    expect(quotaLabel({ remaining: 0, limit: 5 })).toMatch(/usou as 5 perguntas/);
    expect(quotaLabel({ remaining: -2, limit: 5 })).toMatch(/usou as 5/);
  });

  it('cota local depois de um uso nunca passa dos limites', () => {
    const q = { plan: 'free', used: 4, limit: 5, remaining: 1, resetsAt: '' };
    expect(quotaAfterUse(q)).toMatchObject({ used: 5, remaining: 0 });
    expect(quotaAfterUse(quotaAfterUse(q))).toMatchObject({ used: 5, remaining: 0 });
    expect(quotaAfterUse(null)).toBeNull();
  });

  it('"Conectando ao assistente..." desde o primeiro segundo e mais explicação se demorar', () => {
    expect(waitingMessage(0)).toBe('Conectando ao assistente...');
    expect(waitingMessage(8_000)).toMatch(/^Conectando ao assistente/);
    expect(waitingMessage(20_000)).toMatch(/acordando/);
  });

  it('avisos obrigatórios', () => {
    expect(STUDY_DISCLAIMER).toBe('Apoio de estudo gerado por IA. Não substitui a orientação de um pastor, padre ou teólogo.');
    expect(STUDY_PRIVACY_NOTICE).toMatch(/dados pessoais/);
  });
});

describe('convite para entrar (o login não fica dentro do estudo)', () => {
  it('sem login e sem cache, o fluxo só pede conta (sem rede) e o convite leva à página de Conta', async () => {
    const fetchFn = vi.fn();
    const deps: StudyDeps = {
      api: createStudyApi({ baseUrl: BASE, getIdToken: async () => null, fetchImpl: fetchFn as unknown as typeof fetch }),
      cache: createStudyCache(memoryStorage()),
      isSignedIn: () => false,
    };
    expect(await explain(deps, REF, 'palavras')).toEqual({ kind: 'needs-login' });
    expect(await ask(deps, REF, 'O que é graça?')).toEqual({ kind: 'needs-login' });
    expect(fetchFn).not.toHaveBeenCalled();
    expect(STUDY_LOGIN_INVITE.cta).toBe('Entrar na conta');
    expect(STUDY_LOGIN_INVITE.body).toContain('5 dúvidas por dia');
  });
});
