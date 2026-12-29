import { describe, expect, it } from 'vitest';

import { buildPagerItems, itemIndexForPage, resolveSettle, stepTarget } from './pager';
import { SWIPE_THRESHOLD, keyToPageDelta, swipeDirection } from './swipe';

describe('swipeDirection', () => {
  it('arrastar para a esquerda avança e para a direita volta', () => {
    expect(swipeDirection({ dx: -120, dy: 4 })).toBe('next');
    expect(swipeDirection({ dx: 120, dy: -4 })).toBe('prev');
  });

  it('arraste curto não troca de página', () => {
    expect(swipeDirection({ dx: -(SWIPE_THRESHOLD - 1), dy: 0 })).toBeNull();
    expect(swipeDirection({ dx: SWIPE_THRESHOLD - 1, dy: 0 })).toBeNull();
    expect(swipeDirection({ dx: 0, dy: 0 })).toBeNull();
  });

  it('arraste no limite exato conta', () => {
    expect(swipeDirection({ dx: -SWIPE_THRESHOLD, dy: 0 })).toBe('next');
    expect(swipeDirection({ dx: SWIPE_THRESHOLD, dy: 0 })).toBe('prev');
  });

  it('arraste mais vertical que horizontal (rolagem) é ignorado', () => {
    expect(swipeDirection({ dx: -80, dy: 200 })).toBeNull();
    expect(swipeDirection({ dx: 80, dy: -80 })).toBeNull();
  });

  it('aceita outro limite e ignora valores inválidos', () => {
    expect(swipeDirection({ dx: -20, dy: 0 }, 10)).toBe('next');
    expect(swipeDirection({ dx: Number.NaN, dy: 0 })).toBeNull();
    expect(swipeDirection({ dx: -100, dy: Number.POSITIVE_INFINITY })).toBeNull();
  });
});

describe('teclado (web)', () => {
  it('seta direita avança e seta esquerda volta', () => {
    expect(keyToPageDelta('ArrowRight')).toBe(1);
    expect(keyToPageDelta('ArrowLeft')).toBe(-1);
  });

  it('outras teclas não fazem nada', () => {
    for (const key of ['ArrowUp', 'ArrowDown', 'Enter', ' ', 'a', '']) expect(keyToPageDelta(key)).toBeNull();
  });
});

/** Quem decide o destino é o carrossel: aqui conferimos a ponta a ponta de um arraste. */
function swipeFrom(pageIndex: number, pageCount: number, hasPrev: boolean, hasNext: boolean, dx: number) {
  const items = buildPagerItems(pageCount, hasPrev, hasNext);
  const direction = swipeDirection({ dx, dy: 0 });
  if (!direction) return null;
  const target = stepTarget(items.length, itemIndexForPage(pageIndex, hasPrev), direction === 'next' ? 1 : -1);
  return target === null ? null : resolveSettle(items, target);
}

describe('limites de página e de capítulo', () => {
  it('no meio do capítulo, arrastar vai para a página vizinha', () => {
    expect(swipeFrom(2, 5, true, true, -100)).toEqual({ type: 'page', pageIndex: 3 });
    expect(swipeFrom(2, 5, true, true, 100)).toEqual({ type: 'page', pageIndex: 1 });
  });

  it('na última página, arrastar para a esquerda abre o próximo capítulo', () => {
    expect(swipeFrom(4, 5, true, true, -100)).toEqual({ type: 'next' });
  });

  it('na primeira página, arrastar para a direita abre o capítulo anterior', () => {
    expect(swipeFrom(0, 5, true, true, 100)).toEqual({ type: 'prev' });
  });

  it('no começo do livro não há para onde voltar', () => {
    expect(swipeFrom(0, 5, false, true, 100)).toBeNull();
  });

  it('no fim do livro não há para onde avançar', () => {
    expect(swipeFrom(4, 5, true, false, -100)).toBeNull();
  });

  it('capítulo de uma página só: ambos os lados trocam de capítulo', () => {
    expect(swipeFrom(0, 1, true, true, -100)).toEqual({ type: 'next' });
    expect(swipeFrom(0, 1, true, true, 100)).toEqual({ type: 'prev' });
    expect(swipeFrom(0, 1, false, false, -100)).toBeNull();
    expect(swipeFrom(0, 1, false, false, 100)).toBeNull();
  });
});
