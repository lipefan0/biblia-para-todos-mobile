import { describe, expect, it } from 'vitest';

import {
  STUDY_CACHE_KEY,
  STUDY_CACHE_LIMIT,
  createStudyCache,
  insertExplanation,
  loadNoticeDismissed,
  parseStudyCache,
  saveNoticeDismissed,
  studyCacheKey,
  type KeyValueStorage,
} from './study-cache';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: async (key) => data[key] ?? null,
    setItem: async (key, value) => {
      data[key] = value;
    },
    removeItem: async (key) => {
      delete data[key];
    },
  };
}

const ref = (verse: number, version = 'nvi') => ({ version, abbrev: 'jo', chapter: 3, verse });

describe('study-cache', () => {
  it('a chave junta versão, livro, capítulo, versículo e modo', () => {
    expect(studyCacheKey({ version: 'NVI', abbrev: 'JO', chapter: 3, verse: 16 }, 'palavras')).toBe('nvi/jo/3/16/palavras');
  });

  it('guarda e devolve; modos diferentes não se misturam', async () => {
    const cache = createStudyCache(memoryStorage());
    await cache.put(ref(16), 'palavras', 'texto A');
    expect(await cache.get(ref(16), 'palavras')).toBe('texto A');
    expect(await cache.get(ref(16), 'contexto')).toBeNull();
    expect(await cache.get(ref(17), 'palavras')).toBeNull();
    expect(await cache.get(ref(16, 'acf'), 'palavras')).toBeNull();
  });

  it('persiste no armazenamento (outra instância lê)', async () => {
    const storage = memoryStorage();
    await createStudyCache(storage).put(ref(1), 'contexto', 'guardado');
    expect(await createStudyCache(storage).get(ref(1), 'contexto')).toBe('guardado');
  });

  it('mantém só as últimas 30 explicações (as mais antigas saem)', async () => {
    const cache = createStudyCache(memoryStorage());
    for (let v = 1; v <= STUDY_CACHE_LIMIT + 5; v++) await cache.put(ref(v), 'palavras', `v${v}`);
    expect(await cache.get(ref(1), 'palavras')).toBeNull();
    expect(await cache.get(ref(5), 'palavras')).toBeNull();
    expect(await cache.get(ref(6), 'palavras')).toBe('v6');
    expect(await cache.get(ref(STUDY_CACHE_LIMIT + 5), 'palavras')).toBe(`v${STUDY_CACHE_LIMIT + 5}`);
  });

  it('regravar a mesma chave não duplica e a põe como a mais recente', () => {
    const list = insertExplanation(
      [
        { key: 'a', text: '1', savedAt: 1 },
        { key: 'b', text: '2', savedAt: 2 },
      ],
      { key: 'b', text: '2 novo', savedAt: 3 },
    );
    expect(list.map((e) => e.key)).toEqual(['b', 'a']);
    expect(list[0].text).toBe('2 novo');
  });

  it('gravações seguidas não se perdem', async () => {
    const storage = memoryStorage();
    const cache = createStudyCache(storage);
    await Promise.all([cache.put(ref(1), 'palavras', 'a'), cache.put(ref(2), 'palavras', 'b'), cache.put(ref(3), 'palavras', 'c')]);
    expect(parseStudyCache(storage.data[STUDY_CACHE_KEY])).toHaveLength(3);
  });

  it('dados corrompidos viram cache vazio, sem erro', async () => {
    expect(parseStudyCache('{não é json')).toEqual([]);
    expect(parseStudyCache('{"a":1}')).toEqual([]);
    expect(parseStudyCache(JSON.stringify([{ key: 1 }, null, { key: 'k', text: '' }, { key: 'ok', text: 'texto' }]))).toEqual([
      { key: 'ok', text: 'texto', savedAt: 0 },
    ]);
    const cache = createStudyCache(memoryStorage({ [STUDY_CACHE_KEY]: 'lixo' }));
    expect(await cache.get(ref(1), 'palavras')).toBeNull();
  });

  it('armazenamento que falha não derruba nada', async () => {
    const broken: KeyValueStorage = {
      getItem: async () => {
        throw new Error('sem disco');
      },
      setItem: async () => {
        throw new Error('sem disco');
      },
      removeItem: async () => {
        throw new Error('sem disco');
      },
    };
    const cache = createStudyCache(broken);
    await expect(cache.put(ref(1), 'palavras', 'x')).resolves.toBeUndefined();
    await expect(cache.get(ref(1), 'palavras')).resolves.toBeNull();
    await expect(cache.clear()).resolves.toBeUndefined();
    await expect(loadNoticeDismissed(broken)).resolves.toBe(false);
  });

  it('aviso do primeiro uso: aparece até ser dispensado', async () => {
    const storage = memoryStorage();
    expect(await loadNoticeDismissed(storage)).toBe(false);
    await saveNoticeDismissed(storage);
    expect(await loadNoticeDismissed(storage)).toBe(true);
  });
});
