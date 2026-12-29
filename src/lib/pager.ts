/**
 * Itens do carrossel horizontal de páginas. Nas pontas há uma página-sentinela
 * ("capítulo anterior" / "próximo capítulo"): ao parar nela, o app troca de capítulo.
 */

export type PagerItem = { kind: 'prev' } | { kind: 'page'; pageIndex: number } | { kind: 'next' };

export type SettleResult = { type: 'prev' } | { type: 'next' } | { type: 'page'; pageIndex: number };

export function buildPagerItems(pageCount: number, hasPrevChapter: boolean, hasNextChapter: boolean): PagerItem[] {
  const items: PagerItem[] = [];
  if (hasPrevChapter) items.push({ kind: 'prev' });
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) items.push({ kind: 'page', pageIndex });
  if (hasNextChapter) items.push({ kind: 'next' });
  return items;
}

/** Posição de uma página no carrossel (conta a sentinela do início, se houver). */
export function itemIndexForPage(pageIndex: number, hasPrevChapter: boolean): number {
  return pageIndex + (hasPrevChapter ? 1 : 0);
}

/** Índice no carrossel a partir do deslocamento horizontal, sempre dentro dos limites. */
export function itemIndexFromOffset(offsetX: number, pageWidth: number, itemCount: number): number {
  if (!(pageWidth > 0) || itemCount <= 0) return 0;
  return Math.min(Math.max(Math.round(offsetX / pageWidth), 0), itemCount - 1);
}

/** O que fazer quando o carrossel para no item `itemIndex`. */
export function resolveSettle(items: readonly PagerItem[], itemIndex: number): SettleResult | null {
  const item = items[itemIndex];
  if (!item) return null;
  if (item.kind === 'prev') return { type: 'prev' };
  if (item.kind === 'next') return { type: 'next' };
  return { type: 'page', pageIndex: item.pageIndex };
}

/** Item de destino ao virar `delta` páginas; `null` se já está na ponta. */
export function stepTarget(itemCount: number, current: number, delta: number): number | null {
  const target = current + delta;
  if (target < 0 || target >= itemCount || target === current) return null;
  return target;
}
