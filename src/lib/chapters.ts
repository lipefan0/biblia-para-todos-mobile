/** Navegação entre capítulos de um livro (1..total). */

export function clampChapter(chapter: number, total: number): number {
  if (!Number.isFinite(chapter)) return 1;
  return Math.min(Math.max(Math.trunc(chapter), 1), Math.max(total, 1));
}

/** Lê o capítulo vindo da rota; devolve `null` se não for um inteiro dentro de 1..total. */
export function parseChapterParam(raw: string | string[] | undefined, total: number): number | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d+$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 && n <= total ? n : null;
}

/** Lê o versículo (opcional) vindo da rota. */
export function parseVerseParam(raw: string | string[] | undefined): number | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d+$/.test(value)) return undefined;
  const n = Number(value);
  return n >= 1 ? n : undefined;
}

export function previousChapter(current: number): number | null {
  return current > 1 ? current - 1 : null;
}

export function nextChapter(current: number, total: number): number | null {
  return current < total ? current + 1 : null;
}

/** `[1, 2, ..., total]`, para a grade de capítulos. */
export function chapterNumbers(total: number): number[] {
  return Array.from({ length: Math.max(total, 0) }, (_, i) => i + 1);
}
