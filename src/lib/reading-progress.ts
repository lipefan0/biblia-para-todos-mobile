/**
 * Progresso de leitura, separado por modo. Ler ou marcar num modo nunca mexe nos outros.
 * Tudo aqui é puro (sem React) e vive no aparelho (AsyncStorage), então funciona sem internet.
 */
import { chaptersOfBook, isKnownBook } from './canon';
import { DEFAULT_MODE, READING_MODE_IDS, isReadingMode, type ReadingModeId } from './reading-modes';

export const READING_MODES_STORAGE_KEY = '@biblia-para-todos:reading-modes:v1';

export type ModePosition = {
  abbrev: string;
  /** A partir de 1. */
  chapter: number;
  /** Quando foi aberto (ISO 8601). */
  updatedAt: string;
};

export type ModeProgress = {
  lastPosition: ModePosition | null;
  /** `abreviação -> números dos capítulos lidos` (sem repetição, em ordem). */
  completedChapters: Record<string, number[]>;
};

export type ReadingModesState = {
  activeMode: ReadingModeId;
  progressByMode: Record<ReadingModeId, ModeProgress>;
};

export type ChapterRef = { abbrev: string; chapter: number };

function emptyProgress(): ModeProgress {
  return { lastPosition: null, completedChapters: {} };
}

export function createInitialState(): ReadingModesState {
  return {
    activeMode: DEFAULT_MODE,
    progressByMode: { normal: emptyProgress(), cronologica: emptyProgress(), ideal: emptyProgress() },
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidChapter(abbrev: string, chapter: unknown): chapter is number {
  return typeof chapter === 'number' && Number.isInteger(chapter) && chapter >= 1 && chapter <= chaptersOfBook(abbrev);
}

function sanitizePosition(value: unknown): ModePosition | null {
  if (!isObject(value) || !isKnownBook(value.abbrev) || !isValidChapter(value.abbrev, value.chapter)) return null;
  const updatedAt =
    typeof value.updatedAt === 'string' && !Number.isNaN(Date.parse(value.updatedAt))
      ? value.updatedAt
      : new Date(0).toISOString();
  return { abbrev: value.abbrev, chapter: value.chapter, updatedAt };
}

function sanitizeCompleted(value: unknown): Record<string, number[]> {
  const result: Record<string, number[]> = {};
  if (!isObject(value)) return result;
  for (const [abbrev, chapters] of Object.entries(value)) {
    if (!isKnownBook(abbrev) || !Array.isArray(chapters)) continue;
    const valid = [...new Set(chapters.filter((chapter) => isValidChapter(abbrev, chapter)))].sort((a, b) => a - b);
    if (valid.length > 0) result[abbrev] = valid;
  }
  return result;
}

function sanitizeProgress(value: unknown): ModeProgress {
  if (!isObject(value)) return emptyProgress();
  return {
    lastPosition: sanitizePosition(value.lastPosition),
    completedChapters: sanitizeCompleted(value.completedChapters),
  };
}

/**
 * Lê o que foi guardado. Aceita estados antigos, incompletos ou com lixo: modo ausente começa vazio,
 * livro/capítulo que não existe (ex.: Tito 4, Filemom 2) é descartado, e texto que não é JSON
 * volta ao estado inicial, sem quebrar o app.
 */
export function parseReadingModes(raw: string | null | undefined): ReadingModesState {
  const initial = createInitialState();
  if (!raw) return initial;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return initial;
  }
  if (!isObject(data)) return initial;

  const stored = isObject(data.progressByMode) ? data.progressByMode : {};
  const progressByMode = { ...initial.progressByMode };
  for (const mode of READING_MODE_IDS) progressByMode[mode] = sanitizeProgress(stored[mode]);

  return { activeMode: isReadingMode(data.activeMode) ? data.activeMode : DEFAULT_MODE, progressByMode };
}

export function serializeReadingModes(state: ReadingModesState): string {
  return JSON.stringify({ activeMode: state.activeMode, progressByMode: state.progressByMode });
}

function withMode(state: ReadingModesState, mode: ReadingModeId, progress: ModeProgress): ReadingModesState {
  return { ...state, progressByMode: { ...state.progressByMode, [mode]: progress } };
}

export function setActiveMode(state: ReadingModesState, mode: ReadingModeId): ReadingModesState {
  return state.activeMode === mode ? state : { ...state, activeMode: mode };
}

/** Guarda onde o usuário está no modo. Não toca nos outros modos. */
export function recordPosition(
  state: ReadingModesState,
  mode: ReadingModeId,
  ref: ChapterRef,
  now: Date = new Date(),
): ReadingModesState {
  if (!isKnownBook(ref.abbrev) || !isValidChapter(ref.abbrev, ref.chapter)) return state;
  const current = state.progressByMode[mode];
  const last = current.lastPosition;
  if (last && last.abbrev === ref.abbrev && last.chapter === ref.chapter) return state;
  return withMode(state, mode, {
    ...current,
    lastPosition: { abbrev: ref.abbrev, chapter: ref.chapter, updatedAt: now.toISOString() },
  });
}

export function isChapterRead(state: ReadingModesState, mode: ReadingModeId, ref: ChapterRef): boolean {
  return (state.progressByMode[mode].completedChapters[ref.abbrev] ?? []).includes(ref.chapter);
}

/** Marca (ou desmarca) um capítulo como lido só no modo indicado. */
export function setChapterRead(
  state: ReadingModesState,
  mode: ReadingModeId,
  ref: ChapterRef,
  read: boolean,
): ReadingModesState {
  if (!isKnownBook(ref.abbrev) || !isValidChapter(ref.abbrev, ref.chapter)) return state;
  if (isChapterRead(state, mode, ref) === read) return state;

  const current = state.progressByMode[mode];
  const chapters = current.completedChapters[ref.abbrev] ?? [];
  const next = read
    ? [...chapters, ref.chapter].sort((a, b) => a - b)
    : chapters.filter((chapter) => chapter !== ref.chapter);

  const completedChapters = { ...current.completedChapters };
  if (next.length > 0) completedChapters[ref.abbrev] = next;
  else delete completedChapters[ref.abbrev];

  return withMode(state, mode, { ...current, completedChapters });
}

/** Zera só o modo indicado (posição e capítulos lidos). Os outros ficam como estão. */
export function resetMode(state: ReadingModesState, mode: ReadingModeId): ReadingModesState {
  return withMode(state, mode, emptyProgress());
}

export function hasProgress(progress: ModeProgress): boolean {
  return progress.lastPosition !== null || Object.keys(progress.completedChapters).length > 0;
}

/** O pedaço do AsyncStorage que usamos (permite testar com um armazenamento de mentira). */
export type ReadingStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
};

/** Lê o progresso guardado; se o armazenamento falhar, começa do zero (sem apagar nada). */
export async function loadReadingModes(storage: ReadingStorage): Promise<ReadingModesState> {
  try {
    return parseReadingModes(await storage.getItem(READING_MODES_STORAGE_KEY));
  } catch {
    return createInitialState();
  }
}

/** Guarda o progresso. Falha em silêncio: vale só nesta sessão. */
export async function saveReadingModes(storage: ReadingStorage, state: ReadingModesState): Promise<void> {
  try {
    await storage.setItem(READING_MODES_STORAGE_KEY, serializeReadingModes(state));
  } catch {
    // sem armazenamento disponível
  }
}
