/**
 * Monta as linhas da aba Bíblia para o modo escolhido: no Padrão, a lista de sempre (com filtro por
 * testamento); na Cronológica e na Ideal, os livros agrupados em épocas ou etapas.
 */
import { filterBooks, normalizeText, type TestamentFilter } from './books';
import {
  MODE_GROUPS,
  MODE_INFO,
  chaptersReadInBook,
  isBookComplete,
  nextBookOf,
  progressOfGroup,
  type CompletedChapters,
  type Progress,
  type ReadingModeId,
} from './reading-modes';
import type { Book } from '../types/bible';

export type BibleRow =
  | {
      kind: 'group';
      key: string;
      /** "Etapa 1", "Época 8". */
      label: string;
      title: string;
      description: string;
      progress: Progress;
    }
  | {
      kind: 'book';
      key: string;
      book: Book;
      /** Capítulos já lidos neste modo. */
      read: number;
      complete: boolean;
      /** O próximo livro a ler (destaque suave, só no modo Ideal). */
      next: boolean;
    };

export function buildBibleRows(
  mode: ReadingModeId,
  books: readonly Book[],
  completed: CompletedChapters,
  options: { testament: TestamentFilter; query: string },
): BibleRow[] {
  const bookRow = (book: Book, next: string | null): BibleRow => ({
    kind: 'book',
    key: book.abbrev,
    book,
    read: chaptersReadInBook(completed, book.abbrev),
    complete: isBookComplete(completed, book.abbrev),
    next: book.abbrev === next,
  });

  if (mode === 'normal') {
    return filterBooks(books, options.testament, options.query).map((book) => bookRow(book, null));
  }

  const query = normalizeText(options.query);
  const byAbbrev = new Map(books.map((book) => [book.abbrev, book]));
  const next = mode === 'ideal' ? nextBookOf(mode, completed) : null;
  const rows: BibleRow[] = [];

  MODE_GROUPS[mode].forEach((group, index) => {
    const visible = group.books
      .map((abbrev) => byAbbrev.get(abbrev))
      .filter((book): book is Book => book !== undefined)
      .filter((book) => query === '' || normalizeText(book.name).includes(query));
    if (visible.length === 0) return;
    rows.push({
      kind: 'group',
      key: `group-${group.id}`,
      label: `${MODE_INFO[mode].groupNoun} ${index + 1}`,
      title: group.title,
      description: group.description,
      progress: progressOfGroup(completed, group),
    });
    for (const book of visible) rows.push(bookRow(book, next));
  });

  return rows;
}
