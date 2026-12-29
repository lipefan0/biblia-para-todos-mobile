/**
 * Os 66 livros da Bíblia, na ordem canônica, com nome e número de capítulos.
 * Serve de referência fixa (funciona sem internet) para os modos de leitura e para corrigir
 * o que a API informa errado.
 */
import type { Testament } from '../types/bible';

export type CanonBook = {
  /** Abreviação usada nas rotas e pela API (`job` é Jó; `jo` é João). */
  abbrev: string;
  name: string;
  testament: Testament;
  chapters: number;
};

const vt = (abbrev: string, name: string, chapters: number): CanonBook => ({
  abbrev,
  name,
  testament: 'VT',
  chapters,
});
const nt = (abbrev: string, name: string, chapters: number): CanonBook => ({
  abbrev,
  name,
  testament: 'NT',
  chapters,
});

/** Ordem canônica (a do modo Padrão). */
export const CANON: readonly CanonBook[] = [
  vt('gn', 'Gênesis', 50),
  vt('ex', 'Êxodo', 40),
  vt('lv', 'Levítico', 27),
  vt('nm', 'Números', 36),
  vt('dt', 'Deuteronômio', 34),
  vt('js', 'Josué', 24),
  vt('jz', 'Juízes', 21),
  vt('rt', 'Rute', 4),
  vt('1sm', '1 Samuel', 31),
  vt('2sm', '2 Samuel', 24),
  vt('1rs', '1 Reis', 22),
  vt('2rs', '2 Reis', 25),
  vt('1cr', '1 Crônicas', 29),
  vt('2cr', '2 Crônicas', 36),
  vt('ed', 'Esdras', 10),
  vt('ne', 'Neemias', 13),
  vt('et', 'Ester', 10),
  vt('job', 'Jó', 42),
  vt('sl', 'Salmos', 150),
  vt('pv', 'Provérbios', 31),
  vt('ec', 'Eclesiastes', 12),
  vt('ct', 'Cantares de Salomão', 8),
  vt('is', 'Isaías', 66),
  vt('jr', 'Jeremias', 52),
  vt('lm', 'Lamentações de Jeremias', 5),
  vt('ez', 'Ezequiel', 48),
  vt('dn', 'Daniel', 12),
  vt('os', 'Oseias', 14),
  vt('jl', 'Joel', 3),
  vt('am', 'Amós', 9),
  vt('ob', 'Obadias', 1),
  vt('jn', 'Jonas', 4),
  vt('mq', 'Miqueias', 7),
  vt('na', 'Naum', 3),
  vt('hc', 'Habacuque', 3),
  vt('sf', 'Sofonias', 3),
  vt('ag', 'Ageu', 2),
  vt('zc', 'Zacarias', 14),
  vt('ml', 'Malaquias', 4),
  nt('mt', 'Mateus', 28),
  nt('mc', 'Marcos', 16),
  nt('lc', 'Lucas', 24),
  nt('jo', 'João', 21),
  nt('at', 'Atos', 28),
  nt('rm', 'Romanos', 16),
  nt('1co', '1 Coríntios', 16),
  nt('2co', '2 Coríntios', 13),
  nt('gl', 'Gálatas', 6),
  nt('ef', 'Efésios', 6),
  nt('fp', 'Filipenses', 4),
  nt('cl', 'Colossenses', 4),
  nt('1ts', '1 Tessalonicenses', 5),
  nt('2ts', '2 Tessalonicenses', 3),
  nt('1tm', '1 Timóteo', 6),
  nt('2tm', '2 Timóteo', 4),
  nt('tt', 'Tito', 3),
  nt('fm', 'Filemom', 1),
  nt('hb', 'Hebreus', 13),
  nt('tg', 'Tiago', 5),
  nt('1pe', '1 Pedro', 5),
  nt('2pe', '2 Pedro', 3),
  nt('1jo', '1 João', 5),
  nt('2jo', '2 João', 1),
  nt('3jo', '3 João', 1),
  nt('jd', 'Judas', 1),
  nt('ap', 'Apocalipse', 22),
];

/** Abreviações na ordem canônica. */
export const CANON_ORDER: readonly string[] = CANON.map((book) => book.abbrev);

/** Total de capítulos da Bíblia (1189). */
export const TOTAL_CHAPTERS: number = CANON.reduce((sum, book) => sum + book.chapters, 0);

/**
 * A API pública informa a quantidade errada de capítulos de alguns livros
 * (Tito: devolve 2, tem 3; Filemom: devolve 4, tem 1). Estes valores valem sobre os da API.
 */
export const CHAPTER_COUNT_OVERRIDES: Readonly<Record<string, number>> = { tt: 3, fm: 1 };

const BY_ABBREV: ReadonlyMap<string, CanonBook> = new Map(CANON.map((book) => [book.abbrev, book]));

export function findCanonBook(abbrev: string): CanonBook | undefined {
  return BY_ABBREV.get(abbrev);
}

export function isKnownBook(abbrev: unknown): abbrev is string {
  return typeof abbrev === 'string' && BY_ABBREV.has(abbrev);
}

/** Capítulos que um livro tem de fato (0 se a abreviação não existe). */
export function chaptersOfBook(abbrev: string): number {
  return BY_ABBREV.get(abbrev)?.chapters ?? 0;
}

/** Corrige a contagem vinda da API: a tabela de correções vence; o resto fica como a API informou. */
export function correctChapterCount(abbrev: string, apiCount: number): number {
  return CHAPTER_COUNT_OVERRIDES[abbrev] ?? apiCount;
}

/** Nome do livro: o da lista da API, quando houver, senão o da tabela fixa. */
export function bookNameOf(abbrev: string, books?: readonly { abbrev: string; name: string }[]): string {
  return books?.find((book) => book.abbrev === abbrev)?.name ?? BY_ABBREV.get(abbrev)?.name ?? abbrev;
}
