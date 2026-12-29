import { describe, expect, it } from 'vitest';

import { TOTAL_CHAPTERS } from './canon';
import {
  READING_MODES_STORAGE_KEY,
  createInitialState,
  hasProgress,
  isChapterRead,
  loadReadingModes,
  parseReadingModes,
  recordPosition,
  resetMode,
  saveReadingModes,
  serializeReadingModes,
  setActiveMode,
  setChapterRead,
  type ReadingStorage,
} from './reading-progress';
import { READING_MODE_IDS, progressOfMode } from './reading-modes';

const NOW = new Date('2026-12-29T10:00:00.000Z');

function memoryStorage(initial: Record<string, string> = {}): ReadingStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: async (key) => data[key] ?? null,
    setItem: async (key, value) => {
      data[key] = value;
    },
  };
}

describe('estado inicial', () => {
  it('começa no Padrão, sem progresso em nenhum modo', () => {
    const state = createInitialState();
    expect(state.activeMode).toBe('normal');
    for (const mode of READING_MODE_IDS) {
      expect(state.progressByMode[mode]).toEqual({ lastPosition: null, completedChapters: {} });
      expect(hasProgress(state.progressByMode[mode])).toBe(false);
    }
  });
});

describe('isolamento entre modos', () => {
  it('marcar um capítulo num modo não muda os outros', () => {
    const start = createInitialState();
    const next = setChapterRead(start, 'ideal', { abbrev: 'mc', chapter: 1 }, true);
    expect(isChapterRead(next, 'ideal', { abbrev: 'mc', chapter: 1 })).toBe(true);
    expect(isChapterRead(next, 'normal', { abbrev: 'mc', chapter: 1 })).toBe(false);
    expect(isChapterRead(next, 'cronologica', { abbrev: 'mc', chapter: 1 })).toBe(false);
    expect(next.progressByMode.normal).toBe(start.progressByMode.normal);
    expect(next.progressByMode.cronologica).toBe(start.progressByMode.cronologica);
  });

  it('a posição também é por modo', () => {
    let state = createInitialState();
    state = recordPosition(state, 'cronologica', { abbrev: 'gn', chapter: 3 }, NOW);
    state = recordPosition(state, 'ideal', { abbrev: 'mc', chapter: 4 }, NOW);
    expect(state.progressByMode.cronologica.lastPosition).toEqual({ abbrev: 'gn', chapter: 3, updatedAt: NOW.toISOString() });
    expect(state.progressByMode.ideal.lastPosition?.abbrev).toBe('mc');
    expect(state.progressByMode.normal.lastPosition).toBeNull();
  });

  it('o mesmo capítulo lido em dois modos conta separado', () => {
    let state = createInitialState();
    state = setChapterRead(state, 'normal', { abbrev: 'jo', chapter: 3 }, true);
    state = setChapterRead(state, 'ideal', { abbrev: 'jo', chapter: 3 }, true);
    state = setChapterRead(state, 'ideal', { abbrev: 'jo', chapter: 3 }, false);
    expect(isChapterRead(state, 'normal', { abbrev: 'jo', chapter: 3 })).toBe(true);
    expect(isChapterRead(state, 'ideal', { abbrev: 'jo', chapter: 3 })).toBe(false);
  });

  it('mudar o modo ativo não apaga progresso', () => {
    let state = setChapterRead(createInitialState(), 'normal', { abbrev: 'gn', chapter: 1 }, true);
    state = setActiveMode(state, 'ideal');
    expect(state.activeMode).toBe('ideal');
    expect(isChapterRead(state, 'normal', { abbrev: 'gn', chapter: 1 })).toBe(true);
    expect(setActiveMode(state, 'ideal')).toBe(state);
  });

  it('marcar é idempotente, sem repetir e em ordem', () => {
    let state = createInitialState();
    for (const chapter of [3, 1, 3, 2]) state = setChapterRead(state, 'normal', { abbrev: 'gn', chapter }, true);
    expect(state.progressByMode.normal.completedChapters.gn).toEqual([1, 2, 3]);
    state = setChapterRead(state, 'normal', { abbrev: 'gn', chapter: 2 }, false);
    expect(state.progressByMode.normal.completedChapters.gn).toEqual([1, 3]);
  });

  it('ignora capítulos e livros que não existem (Tito 4, Filemom 2, sigla errada)', () => {
    const state = createInitialState();
    expect(setChapterRead(state, 'normal', { abbrev: 'tt', chapter: 4 }, true)).toBe(state);
    expect(setChapterRead(state, 'normal', { abbrev: 'fm', chapter: 2 }, true)).toBe(state);
    expect(setChapterRead(state, 'normal', { abbrev: 'xx', chapter: 1 }, true)).toBe(state);
    expect(recordPosition(state, 'normal', { abbrev: 'fm', chapter: 2 }, NOW)).toBe(state);
    expect(setChapterRead(state, 'normal', { abbrev: 'tt', chapter: 3 }, true)).not.toBe(state);
  });
});

describe('Busca não contamina os modos', () => {
  it('ler pela Busca (modo normal) não altera Cronológica nem Ideal', () => {
    let state = createInitialState();
    state = setChapterRead(state, 'ideal', { abbrev: 'mc', chapter: 1 }, true);
    state = recordPosition(state, 'ideal', { abbrev: 'mc', chapter: 1 }, NOW);
    const before = { ...state.progressByMode };

    const afterSearch = recordPosition(state, 'normal', { abbrev: 'sl', chapter: 23 }, NOW);
    expect(afterSearch.progressByMode.ideal).toBe(before.ideal);
    expect(afterSearch.progressByMode.cronologica).toBe(before.cronologica);
    expect(afterSearch.progressByMode.normal.lastPosition?.abbrev).toBe('sl');
    expect(progressOfMode(afterSearch.progressByMode.cronologica.completedChapters, 'cronologica').done).toBe(0);
  });
});

describe('zerar', () => {
  it('zera só o modo escolhido', () => {
    let state = createInitialState();
    for (const mode of READING_MODE_IDS) {
      state = setChapterRead(state, mode, { abbrev: 'gn', chapter: 1 }, true);
      state = recordPosition(state, mode, { abbrev: 'gn', chapter: 1 }, NOW);
    }
    const reset = resetMode(state, 'cronologica');
    expect(reset.progressByMode.cronologica).toEqual({ lastPosition: null, completedChapters: {} });
    expect(reset.progressByMode.normal).toBe(state.progressByMode.normal);
    expect(reset.progressByMode.ideal).toBe(state.progressByMode.ideal);
    expect(reset.activeMode).toBe(state.activeMode);
    expect(hasProgress(reset.progressByMode.cronologica)).toBe(false);
    expect(hasProgress(reset.progressByMode.ideal)).toBe(true);
  });
});

describe('persistência', () => {
  it('guarda e lê de volta, na chave versionada', async () => {
    const storage = memoryStorage();
    let state = setActiveMode(createInitialState(), 'ideal');
    state = setChapterRead(state, 'ideal', { abbrev: 'mc', chapter: 2 }, true);
    state = recordPosition(state, 'cronologica', { abbrev: 'gn', chapter: 5 }, NOW);
    await saveReadingModes(storage, state);
    expect(Object.keys(storage.data)).toEqual([READING_MODES_STORAGE_KEY]);
    expect(READING_MODES_STORAGE_KEY).toBe('@biblia-para-todos:reading-modes:v1');
    expect(await loadReadingModes(storage)).toEqual(state);
  });

  it('sem nada guardado, devolve o estado inicial', async () => {
    expect(await loadReadingModes(memoryStorage())).toEqual(createInitialState());
  });

  it('falha ao ler ou gravar não derruba o app', async () => {
    const broken: ReadingStorage = {
      getItem: async () => {
        throw new Error('sem acesso');
      },
      setItem: async () => {
        throw new Error('sem espaço');
      },
    };
    expect(await loadReadingModes(broken)).toEqual(createInitialState());
    await expect(saveReadingModes(broken, createInitialState())).resolves.toBeUndefined();
  });

  it('dados corrompidos viram o estado inicial', () => {
    for (const raw of [null, undefined, '', 'não é json', '[]', '42', '{"activeMode":"ideal"']) {
      expect(parseReadingModes(raw)).toEqual(createInitialState());
    }
  });

  it('limpa o que não vale: modo inválido, livros e capítulos inexistentes, repetidos e fora de ordem', () => {
    const raw = JSON.stringify({
      activeMode: 'turbo',
      progressByMode: {
        normal: {
          lastPosition: { abbrev: 'fm', chapter: 2, updatedAt: NOW.toISOString() },
          completedChapters: { tt: [4, 3, 1, 3], fm: [1, 2], xx: [1], gn: [2, 1, 'a', -1, 0, 1.5] },
        },
        ideal: { lastPosition: { abbrev: 'mc', chapter: 4, updatedAt: NOW.toISOString() } },
      },
    });
    const state = parseReadingModes(raw);
    expect(state.activeMode).toBe('normal');
    expect(state.progressByMode.normal.lastPosition).toBeNull();
    expect(state.progressByMode.normal.completedChapters).toEqual({ tt: [1, 3], fm: [1], gn: [1, 2] });
    expect(state.progressByMode.ideal.lastPosition?.chapter).toBe(4);
    expect(state.progressByMode.ideal.completedChapters).toEqual({});
    expect(state.progressByMode.cronologica).toEqual({ lastPosition: null, completedChapters: {} });
  });

  it('o total de capítulos continua 1189 mesmo com dados exagerados', () => {
    const all = Object.fromEntries(['tt', 'fm'].map((b) => [b, [1, 2, 3, 4, 5]]));
    const state = parseReadingModes(JSON.stringify({ progressByMode: { normal: { completedChapters: all } } }));
    expect(progressOfMode(state.progressByMode.normal.completedChapters, 'normal').done).toBe(4);
    expect(progressOfMode({}, 'normal').total).toBe(TOTAL_CHAPTERS);
  });

  it('serializar e ler de novo não muda nada', () => {
    const state = setChapterRead(createInitialState(), 'normal', { abbrev: 'gn', chapter: 1 }, true);
    expect(parseReadingModes(serializeReadingModes(state))).toEqual(state);
  });
});
