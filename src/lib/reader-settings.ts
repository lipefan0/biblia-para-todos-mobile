import { DEFAULT_VERSION, sanitizeVersion } from './versions';

export const FONT_SCALES = [0.85, 1, 1.15, 1.3, 1.5] as const;
export const DEFAULT_FONT_INDEX = 1;
export const SETTINGS_STORAGE_KEY = 'biblia-para-todos:settings:v1';

export type ReaderSettings = {
  version: string;
  /** Posição em `FONT_SCALES`. */
  fontIndex: number;
};

export const DEFAULT_SETTINGS: ReaderSettings = { version: DEFAULT_VERSION, fontIndex: DEFAULT_FONT_INDEX };

export function clampFontIndex(index: number): number {
  if (!Number.isFinite(index)) return DEFAULT_FONT_INDEX;
  return Math.min(Math.max(Math.trunc(index), 0), FONT_SCALES.length - 1);
}

/** `-1` diminui, `+1` aumenta, `0` volta ao padrão. */
export function stepFontIndex(current: number, direction: -1 | 0 | 1): number {
  if (direction === 0) return DEFAULT_FONT_INDEX;
  return clampFontIndex(current + direction);
}

export function fontScale(index: number): number {
  return FONT_SCALES[clampFontIndex(index)];
}

/** Lê o que foi guardado; qualquer coisa inválida volta ao padrão, sem quebrar o app. */
export function parseStoredSettings(raw: string | null | undefined): ReaderSettings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null) return DEFAULT_SETTINGS;
    const { version, fontIndex } = data as { version?: unknown; fontIndex?: unknown };
    return {
      version: sanitizeVersion(version),
      fontIndex: typeof fontIndex === 'number' ? clampFontIndex(fontIndex) : DEFAULT_FONT_INDEX,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function serializeSettings(settings: ReaderSettings): string {
  return JSON.stringify(settings);
}
