import { describe, expect, it } from 'vitest';

import { Colors, contrastRatio } from './palette';
import { FAB_HIT_SLOP, FAB_OFFSET, FAB_SIZE, fabReserve } from './study-fab';

describe('botão flutuante do estudo', () => {
  it('é compacto, mas o toque (com a folga) chega a 44 pt', () => {
    expect(FAB_SIZE).toBeLessThanOrEqual(48);
    expect(FAB_SIZE + FAB_HIT_SLOP * 2).toBeGreaterThanOrEqual(44);
  });

  it('a página reserva espaço embaixo só quando o respiro normal não comporta o botão', () => {
    expect(fabReserve(16)).toBe(FAB_SIZE + FAB_OFFSET - 16);
    expect(fabReserve(16)).toBeGreaterThan(0);
    expect(fabReserve(FAB_SIZE + FAB_OFFSET)).toBe(0);
    expect(fabReserve(200)).toBe(0);
  });

  it.each(['light', 'dark'] as const)('%s: o ícone (accent) é legível sobre a superfície do botão (AA, 4,5:1)', (scheme) => {
    const c = Colors[scheme];
    // O botão é quase opaco; o que aparece por baixo é o fundo da página ou o versículo em destaque.
    for (const under of [c.backgroundElement, c.background, c.highlight]) {
      expect(contrastRatio(c.accent, under)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
