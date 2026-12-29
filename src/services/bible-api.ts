/**
 * Cliente da API da Bíblia (instância própria, com os mesmos contratos da A Bíblia Digital).
 * A leitura é aberta: nenhuma chamada daqui leva token nem segredo (o token de login só vai
 * para `/api/study/*`, em `study-api.ts`).
 *
 * - Timeout de 30 s por chamada (o plano gratuito do Render dorme e leva até ~30 s para acordar).
 * - Erros HTTP, de rede, de timeout e de resposta inesperada viram `BibleApiError` com mensagem em pt-BR.
 * - Cache em memória de versões, livros e capítulos lidos (e das chamadas em andamento).
 * - URL base: `EXPO_PUBLIC_BIBLE_API_URL` (só o endereço do servidor, sem `/api`; se vier com `/api`, também vale).
 */
import type {
  BibleVersion,
  Book,
  Chapter,
  RandomVerse,
  SearchHit,
  SearchResult,
  Testament,
} from '../types/bible';
import { correctChapterCount } from '../lib/canon';

export const DEFAULT_BIBLE_API_URL = 'https://biblia-para-todos-api.onrender.com';
export const REQUEST_TIMEOUT_MS = 30_000;

export type BibleApiErrorKind = 'http' | 'network' | 'timeout' | 'parse';

export class BibleApiError extends Error {
  readonly kind: BibleApiErrorKind;
  readonly status?: number;

  constructor(kind: BibleApiErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'BibleApiError';
    this.kind = kind;
    this.status = status;
  }
}

/** URL base final: a variável de ambiente se for uma URL http(s) válida, senão a oficial. Sem barra no fim. */
export function resolveBaseUrl(raw: string | undefined | null): string {
  const value = (raw ?? '').trim();
  if (value) {
    try {
      const url = new URL(value);
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        return value.replace(/\/+$/, '');
      }
    } catch {
      // cai no padrão abaixo
    }
  }
  return DEFAULT_BIBLE_API_URL;
}

/** Prefixo das rotas: o endereço do servidor + `/api` (sem duplicar, se a variável já terminar em `/api`). */
export function apiBaseUrl(baseUrl: string): string {
  const root = baseUrl.replace(/\/+$/, '');
  return root.endsWith('/api') ? root : `${root}/api`;
}

export function httpErrorMessage(status: number): string {
  if (status === 429) {
    return 'Muitas consultas seguidas à Bíblia Digital (HTTP 429). Aguarde um instante e tente de novo.';
  }
  if (status === 404) {
    return 'A Bíblia Digital não encontrou o que foi pedido (HTTP 404).';
  }
  if (status >= 500) {
    return `A Bíblia Digital está com problema agora (HTTP ${status}). Tente de novo em instantes.`;
  }
  return `A Bíblia Digital respondeu com erro (HTTP ${status}).`;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type BibleApiOptions = {
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: FetchLike;
};

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseError(what: string): BibleApiError {
  return new BibleApiError('parse', `A Bíblia Digital devolveu uma resposta inesperada (${what}).`);
}

function toNumber(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function toBookRef(value: unknown, what: string): { abbrev: string; name: string } {
  if (!isObject(value) || !isObject(value.abbrev) || typeof value.abbrev.pt !== 'string') {
    throw parseError(what);
  }
  return { abbrev: value.abbrev.pt, name: typeof value.name === 'string' ? value.name : value.abbrev.pt };
}

export function parseBook(value: unknown): Book {
  if (!isObject(value)) throw parseError('livro');
  const ref = toBookRef(value, 'livro');
  const chapters = toNumber(value.chapters);
  if (chapters === null || chapters < 1) throw parseError('livro');
  const testament: Testament = value.testament === 'NT' ? 'NT' : 'VT';
  // A API erra a contagem de alguns livros (Tito e Filemom): vale a tabela de correções.
  return { abbrev: ref.abbrev, name: ref.name, testament, chapters: correctChapterCount(ref.abbrev, chapters) };
}

export function createBibleApi(options: BibleApiOptions = {}) {
  const baseUrl = resolveBaseUrl(options.baseUrl);
  const prefix = apiBaseUrl(baseUrl);
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const fetchImpl: FetchLike = options.fetchImpl ?? ((input, init) => fetch(input, init));

  const cache = new Map<string, Promise<unknown>>();

  async function request(path: string, init?: RequestInit): Promise<unknown> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      let response: Response;
      try {
        response = await fetchImpl(`${prefix}${path}`, {
          ...init,
          headers: { Accept: 'application/json', ...(init?.headers as Record<string, string> | undefined) },
          signal: controller.signal,
        });
      } catch (error) {
        if (timedOut) {
          throw new BibleApiError(
            'timeout',
            `A Bíblia Digital demorou mais de ${Math.round(timeoutMs / 1000)} segundos para responder. Tente de novo.`,
          );
        }
        if (error instanceof BibleApiError) throw error;
        throw new BibleApiError(
          'network',
          'Não foi possível falar com a Bíblia Digital. Verifique sua conexão com a internet.',
        );
      }

      if (!response.ok) {
        throw new BibleApiError('http', httpErrorMessage(response.status), response.status);
      }

      try {
        return await response.json();
      } catch {
        if (timedOut) {
          throw new BibleApiError('timeout', 'A Bíblia Digital demorou demais para responder. Tente de novo.');
        }
        throw parseError('JSON inválido');
      }
    } finally {
      clearTimeout(timer);
    }
  }

  /** Guarda a promessa (inclusive em andamento); se falhar, sai do cache para a próxima tentativa. */
  function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    const hit = cache.get(key);
    if (hit) return hit as Promise<T>;
    const promise = load().catch((error: unknown) => {
      cache.delete(key);
      throw error;
    });
    cache.set(key, promise);
    return promise;
  }

  function segment(value: string | number): string {
    return encodeURIComponent(String(value));
  }

  return {
    baseUrl,

    clearCache() {
      cache.clear();
    },

    /** `GET /check`: a API está de pé? */
    async check(): Promise<boolean> {
      const data = await request('/check');
      return isObject(data) && data.status === 'ok';
    },

    /** `GET /versions` (em cache). */
    getVersions(): Promise<BibleVersion[]> {
      return cached('versions', async () => {
        const data = await request('/versions');
        if (!Array.isArray(data)) throw parseError('versões');
        const versions = data.flatMap((item): BibleVersion[] => {
          if (!isObject(item) || typeof item.version !== 'string') return [];
          return [{ version: item.version, verses: toNumber(item.verses) ?? 0 }];
        });
        if (versions.length === 0) throw parseError('versões');
        return versions;
      });
    },

    /** `GET /books` (em cache): 66 livros. */
    getBooks(): Promise<Book[]> {
      return cached('books', async () => {
        const data = await request('/books');
        if (!Array.isArray(data) || data.length === 0) throw parseError('livros');
        return data.map(parseBook);
      });
    },

    /** `GET /books/:abbrev` (em cache). */
    getBook(abbrev: string): Promise<Book> {
      return cached(`book/${abbrev}`, async () => parseBook(await request(`/books/${segment(abbrev)}`)));
    },

    /** `GET /verses/:version/:abbrev/:chapter` (em cache por versão, livro e capítulo). */
    getChapter(version: string, abbrev: string, chapter: number): Promise<Chapter> {
      return cached(`chapter/${version}/${abbrev}/${chapter}`, async () => {
        const data = await request(`/verses/${segment(version)}/${segment(abbrev)}/${segment(chapter)}`);
        if (!isObject(data) || !Array.isArray(data.verses) || !isObject(data.chapter)) {
          throw parseError('capítulo');
        }
        const number = toNumber(data.chapter.number);
        if (number === null) throw parseError('capítulo');
        const verses = data.verses.flatMap((item) => {
          if (!isObject(item) || typeof item.text !== 'string') return [];
          const n = toNumber(item.number);
          return n === null ? [] : [{ number: n, text: item.text }];
        });
        return { version, book: toBookRef(data.book, 'capítulo'), number, verses };
      });
    },

    /** `GET /verses/:version/random`. Nunca vem do cache: cada chamada pode trazer outro versículo. */
    async getRandomVerse(version: string): Promise<RandomVerse> {
      const data = await request(`/verses/${segment(version)}/random`);
      if (!isObject(data) || typeof data.text !== 'string') throw parseError('versículo');
      const chapter = toNumber(data.chapter);
      const number = toNumber(data.number);
      if (chapter === null || number === null) throw parseError('versículo');
      return { version, book: toBookRef(data.book, 'versículo'), chapter, number, text: data.text };
    },

    /** `POST /verses/search` com `{ version, search }`. Sem cache. */
    async searchVerses(version: string, term: string): Promise<SearchResult> {
      const data = await request('/verses/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version, search: term }),
      });
      if (!isObject(data) || !Array.isArray(data.verses)) throw parseError('busca');
      const verses = data.verses.flatMap((item): SearchHit[] => {
        if (!isObject(item) || typeof item.text !== 'string') return [];
        const chapter = toNumber(item.chapter);
        const number = toNumber(item.number);
        if (chapter === null || number === null) return [];
        return [{ book: toBookRef(item.book, 'busca'), chapter, number, text: item.text }];
      });
      return { version, occurrence: toNumber(data.occurrence) ?? verses.length, verses };
    },
  };
}

export type BibleApi = ReturnType<typeof createBibleApi>;

/** Instância do app. `EXPO_PUBLIC_*` é trocado pelo Expo na hora do bundle. */
export const bibleApi: BibleApi = createBibleApi({ baseUrl: process.env.EXPO_PUBLIC_BIBLE_API_URL });
