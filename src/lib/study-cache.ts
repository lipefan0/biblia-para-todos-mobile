/**
 * Cache local (AsyncStorage) das últimas explicações do assistente, para reler sem nova chamada
 * e sem gastar cota. Guarda só as explicações padronizadas (`palavras` e `contexto`) das últimas
 * ~30 passagens; perguntas livres NUNCA são guardadas (têm texto do próprio usuário).
 * Também guarda se o aviso do primeiro uso já foi dispensado.
 *
 * Fica em `lib`, sem React Native: o armazenamento é injetado (e testado com um de mentira).
 */
import type { StudyMode, StudyRef } from '../types/study';

export const STUDY_CACHE_KEY = 'biblia-para-todos:study-cache:v1';
export const STUDY_NOTICE_KEY = 'biblia-para-todos:study-notice:v1';
export const STUDY_CACHE_LIMIT = 30;

/** O pedaço do AsyncStorage que usamos. */
export type KeyValueStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

export type CachedExplanation = { key: string; text: string; savedAt: number };

/** Chave da explicação: versão, livro, capítulo, versículo e modo. */
export function studyCacheKey(ref: StudyRef, mode: StudyMode): string {
  return `${ref.version.toLowerCase()}/${ref.abbrev.toLowerCase()}/${ref.chapter}/${ref.verse}/${mode}`;
}

/** Lê o que foi guardado; qualquer coisa fora do formato vira lista vazia. */
export function parseStudyCache(raw: string | null | undefined): CachedExplanation[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.flatMap((item): CachedExplanation[] => {
      if (typeof item !== 'object' || item === null) return [];
      const { key, text, savedAt } = item as Record<string, unknown>;
      if (typeof key !== 'string' || typeof text !== 'string' || text.trim() === '') return [];
      return [{ key, text, savedAt: typeof savedAt === 'number' ? savedAt : 0 }];
    });
  } catch {
    return [];
  }
}

/** Põe a explicação no topo (a mais recente primeiro) e corta o excesso. */
export function insertExplanation(
  entries: readonly CachedExplanation[],
  entry: CachedExplanation,
  limit: number = STUDY_CACHE_LIMIT,
): CachedExplanation[] {
  return [entry, ...entries.filter((e) => e.key !== entry.key)].slice(0, limit);
}

export function createStudyCache(storage: KeyValueStorage, options: { limit?: number; now?: () => number } = {}) {
  const limit = options.limit ?? STUDY_CACHE_LIMIT;
  const now = options.now ?? (() => Date.now());
  // Grava uma de cada vez, para duas explicações seguidas não se atropelarem.
  let writing: Promise<void> = Promise.resolve();

  async function read(): Promise<CachedExplanation[]> {
    try {
      return parseStudyCache(await storage.getItem(STUDY_CACHE_KEY));
    } catch {
      return [];
    }
  }

  return {
    /** A explicação guardada, ou `null`. Falha de armazenamento = como se não houvesse cache. */
    async get(ref: StudyRef, mode: StudyMode): Promise<string | null> {
      const key = studyCacheKey(ref, mode);
      return (await read()).find((e) => e.key === key)?.text ?? null;
    },

    /** Guarda a explicação. Falha em silêncio: o cache é só um atalho. */
    put(ref: StudyRef, mode: StudyMode, text: string): Promise<void> {
      const key = studyCacheKey(ref, mode);
      writing = writing.then(async () => {
        try {
          const next = insertExplanation(await read(), { key, text, savedAt: now() }, limit);
          await storage.setItem(STUDY_CACHE_KEY, JSON.stringify(next));
        } catch {
          // sem armazenamento: vale só nesta sessão
        }
      });
      return writing;
    },

    async clear(): Promise<void> {
      try {
        await storage.removeItem(STUDY_CACHE_KEY);
      } catch {
        // nada a fazer
      }
    },
  };
}

export type StudyCache = ReturnType<typeof createStudyCache>;

/** O aviso "não inclua dados pessoais" já foi dispensado? */
export async function loadNoticeDismissed(storage: KeyValueStorage): Promise<boolean> {
  try {
    return (await storage.getItem(STUDY_NOTICE_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function saveNoticeDismissed(storage: KeyValueStorage): Promise<void> {
  try {
    await storage.setItem(STUDY_NOTICE_KEY, '1');
  } catch {
    // sem armazenamento: o aviso volta na próxima sessão
  }
}
