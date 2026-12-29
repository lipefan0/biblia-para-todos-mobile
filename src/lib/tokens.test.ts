import { describe, expect, it } from 'vitest';

import { Colors, contrastRatio } from './palette';
import { MinTouchTarget, Radius, Scrim, Typography } from './tokens';

describe('tokens de design', () => {
  it('raios crescem e a cápsula é a maior', () => {
    const { sm, md, lg, xl, pill } = Radius;
    expect([sm, md, lg, xl, pill]).toEqual([...[sm, md, lg, xl, pill]].sort((a, b) => a - b));
    expect(pill).toBeGreaterThanOrEqual(999);
  });

  it('tipografia: altura de linha maior que o corpo da letra, e leitura confortável', () => {
    for (const style of Object.values(Typography)) expect(style.lineHeight).toBeGreaterThan(style.fontSize);
    expect(Typography.body.fontSize).toBeGreaterThanOrEqual(16);
  });

  it('alvo de toque mínimo e véu', () => {
    expect(MinTouchTarget).toBeGreaterThanOrEqual(44);
    expect(Scrim).toMatch(/^rgba\(/);
  });
});

describe('contraste (AA, 4.5:1) das combinações novas', () => {
  for (const scheme of ['light', 'dark'] as const) {
    const c = Colors[scheme];
    const pairs: [string, string, string][] = [
      ['text', c.text, c.backgroundSelected],
      ['text', c.text, c.backgroundElement],
      // accent sobre backgroundSelected NÃO passa no claro (4,43:1): por isso o app não usa essa combinação.
      ['accent', c.accent, c.highlight],
      ['textSecondary', c.textSecondary, c.backgroundSelected],
      ['onAccent', c.onAccent, c.danger],
      ['text', c.text, c.highlight],
    ];
    it.each(pairs)(`${scheme}: %s sobre o fundo é legível`, (_name, fg, bg) => {
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe('folha de estudo e página de Conta (AA, 4,5:1)', () => {
  for (const scheme of ['light', 'dark'] as const) {
    const c = Colors[scheme];
    const pairs: [string, string, string][] = [
      ['Fechar/links (accent) no fundo da folha', c.accent, c.background],
      ['"Entrar na conta" (onAccent no accent)', c.onAccent, c.accent],
      ['texto nos chips e cartões suaves', c.text, c.backgroundSelected],
      ['texto secundário nos cartões suaves', c.textSecondary, c.backgroundSelected],
      ['placeholder do campo de dúvida', c.textSecondary, c.backgroundSelected],
      ['erro (danger) no cartão suave', c.danger, c.backgroundSelected],
      ['texto do cartão de conta', c.text, c.backgroundElement],
      ['texto secundário do cartão de conta', c.textSecondary, c.backgroundElement],
    ];
    it.each(pairs)(`${scheme}: %s`, (_name, fg, bg) => {
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe('✓ da versão escolhida (seletor de versões)', () => {
  it.each(['light', 'dark'] as const)('%s: o ✓ em `text` sobre a linha selecionada passa de 4,5:1', (scheme) => {
    const c = Colors[scheme];
    expect(contrastRatio(c.text, c.backgroundSelected)).toBeGreaterThanOrEqual(4.5);
  });

  it('no tema claro, `accent` sobre a linha selecionada NÃO passa (por isso o ✓ usa `text`)', () => {
    expect(contrastRatio(Colors.light.accent, Colors.light.backgroundSelected)).toBeLessThan(4.5);
  });
});
