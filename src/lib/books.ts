import type { Book, Testament } from '../types/bible';

export type TestamentFilter = 'all' | Testament;

/** Minúsculas e sem acento, para a busca por nome (`genesis` acha `Gênesis`). */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterBooks(books: readonly Book[], testament: TestamentFilter, query: string): Book[] {
  const q = normalizeText(query);
  return books.filter((book) => {
    if (testament !== 'all' && book.testament !== testament) return false;
    return q === '' || normalizeText(book.name).includes(q);
  });
}

export function findBook(books: readonly Book[], abbrev: string): Book | undefined {
  return books.find((book) => book.abbrev === abbrev);
}

/** `Gênesis 1` ou `João 3:16`. */
export function formatReference(bookName: string, chapter: number, verse?: number): string {
  return verse === undefined ? `${bookName} ${chapter}` : `${bookName} ${chapter}:${verse}`;
}

export function chaptersLabel(total: number): string {
  return total === 1 ? '1 capítulo' : `${total} capítulos`;
}
