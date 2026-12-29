export type SwipeDirection = 'next' | 'prev';

/** Distância mínima (px) para um arraste contar como troca de página. */
export const SWIPE_THRESHOLD = 48;

/**
 * Direção de um arraste horizontal: para a esquerda avança, para a direita volta.
 * Arrastes curtos ou mais verticais que horizontais não contam.
 */
export function swipeDirection(
  delta: { dx: number; dy: number },
  threshold: number = SWIPE_THRESHOLD,
): SwipeDirection | null {
  const { dx, dy } = delta;
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  if (Math.abs(dx) < threshold || Math.abs(dx) <= Math.abs(dy)) return null;
  return dx < 0 ? 'next' : 'prev';
}

/** Teclado (web): seta direita avança (+1), seta esquerda volta (-1). */
export function keyToPageDelta(key: string): -1 | 1 | null {
  if (key === 'ArrowRight') return 1;
  if (key === 'ArrowLeft') return -1;
  return null;
}
