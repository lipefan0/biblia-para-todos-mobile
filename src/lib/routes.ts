import type { Href } from 'expo-router';

import type { Reference } from '../types/bible';
import type { ReadingModeId } from './reading-modes';

/** Valor do parâmetro `pagina` que pede a última página do capítulo. */
export const LAST_PAGE_PARAM = 'ultima';

type ReadParams = { abbrev: string; chapter: string; verse?: string; pagina?: string; mode?: ReadingModeId };

/**
 * Rota de leitura de um capítulo. Com `verse`, abre na página desse versículo (com destaque);
 * com `lastPage`, abre na última página (ao voltar do capítulo seguinte); com `mode`, lê na ordem
 * desse modo (sem `mode`, a leitura é no modo Padrão).
 */
export function readHref(
  { abbrev, chapter, verse }: Reference,
  options: { lastPage?: boolean; mode?: ReadingModeId } = {},
): Href {
  const params: ReadParams = { abbrev, chapter: String(chapter) };
  if (verse !== undefined) params.verse = String(verse);
  if (options.lastPage) params.pagina = LAST_PAGE_PARAM;
  if (options.mode) params.mode = options.mode;
  return { pathname: '/read/[abbrev]/[chapter]', params };
}

export function isLastPageParam(raw: string | string[] | undefined): boolean {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === LAST_PAGE_PARAM;
}

/** Rota de escolha de capítulo de um livro. O modo segue para a leitura. */
export function bookHref(abbrev: string, mode?: ReadingModeId): Href {
  const params: { abbrev: string; mode?: ReadingModeId } = { abbrev };
  if (mode) params.mode = mode;
  return { pathname: '/livro/[abbrev]', params };
}

/** Tela de conta e login (rota do Stack, fora das abas). A leitura volta com `router.back()`. */
export const LOGIN_HREF: Href = '/login';

/** Atalhos da tela inicial: livro e capítulo 1. */
export const SHORTCUTS: readonly { label: string; abbrev: string }[] = [
  { label: 'Salmos', abbrev: 'sl' },
  { label: 'Provérbios', abbrev: 'pv' },
  { label: 'João', abbrev: 'jo' },
  { label: 'Gênesis', abbrev: 'gn' },
];
