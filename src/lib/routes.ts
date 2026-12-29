import type { Href } from 'expo-router';

import type { Reference } from '../types/bible';

/** Rota de leitura de um capítulo (com versículo para destacar, se houver). */
export function readHref({ abbrev, chapter, verse }: Reference): Href {
  return {
    pathname: '/read/[abbrev]/[chapter]',
    params: verse === undefined ? { abbrev, chapter: String(chapter) } : { abbrev, chapter: String(chapter), verse: String(verse) },
  };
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
