export const MIN_SEARCH_LENGTH = 2;

export function normalizeSearchTerm(term: string): string {
  return term.trim().replace(/\s+/g, ' ');
}

export function isSearchTermValid(term: string): boolean {
  return normalizeSearchTerm(term).length >= MIN_SEARCH_LENGTH;
}

export function occurrenceLabel(occurrence: number): string {
  if (occurrence === 0) return 'Nenhum versículo encontrado';
  return occurrence === 1 ? '1 ocorrência' : `${occurrence} ocorrências`;
}
