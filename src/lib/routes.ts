import type { Href } from 'expo-router';

import type { Reference } from '../types/bible';

/** Valor do parâmetro `pagina` que pede a última página do capítulo. */
export const LAST_PAGE_PARAM = 'ultima';

/**
 * Rota de leitura de um capítulo. Com `verse`, abre na página desse versículo (com destaque);
 * com `lastPage`, abre na última página (ao voltar do capítulo seguinte).
 */
export function readHref({ abbrev, chapter, verse }: Reference, options: { lastPage?: boolean } = {}): Href {
  const params: { abbrev: string; chapter: string; verse?: string; pagina?: string } = {
    abbrev,
    chapter: String(chapter),
  };
  if (verse !== undefined) params.verse = String(verse);
  if (options.lastPage) params.pagina = LAST_PAGE_PARAM;
  return { pathname: '/read/[abbrev]/[chapter]', params };
}

export function isLastPageParam(raw: string | string[] | undefined): boolean {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === LAST_PAGE_PARAM;
}

/** Rota de escolha de capítulo de um livro. */
export function bookHref(abbrev: string): Href {
  return { pathname: '/livro/[abbrev]', params: { abbrev } };
}

/** Atalhos da tela inicial: livro e capítulo 1. */
export const SHORTCUTS: readonly { label: string; abbrev: string }[] = [
  { label: 'Salmos', abbrev: 'sl' },
  { label: 'Provérbios', abbrev: 'pv' },
  { label: 'João', abbrev: 'jo' },
  { label: 'Gênesis', abbrev: 'gn' },
];
