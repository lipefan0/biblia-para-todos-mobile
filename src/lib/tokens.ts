/**
 * Tokens de forma do app (raio, tipografia, medidas), ao lado de `palette.ts` (cores) e do `Spacing`
 * de `constants/theme.ts`. Ficam em `lib`, sem React Native, para poderem ser testados.
 * Telas e componentes usam estes valores; nada de números soltos de raio ou fonte.
 */

/** Raios dos cantos. `pill` serve para cápsulas (chips, seletor). */
export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export type TextStyleToken = { fontSize: number; lineHeight: number; fontWeight: 500 | 600 | 700 };

/** Escala de texto. O nome diz o papel, não o tamanho. */
export const Typography = {
  title: { fontSize: 48, lineHeight: 52, fontWeight: 600 },
  subtitle: { fontSize: 32, lineHeight: 44, fontWeight: 600 },
  heading: { fontSize: 22, lineHeight: 30, fontWeight: 600 },
  lead: { fontSize: 20, lineHeight: 30, fontWeight: 500 },
  body: { fontSize: 16, lineHeight: 24, fontWeight: 500 },
  small: { fontSize: 14, lineHeight: 20, fontWeight: 500 },
  smallBold: { fontSize: 14, lineHeight: 20, fontWeight: 700 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: 500 },
} as const satisfies Record<string, TextStyleToken>;

/** Alvo mínimo de toque (HIG e Material: 44). */
export const MinTouchTarget = 44;

/** Tela que escurece o fundo atrás de uma folha (bottom sheet). Igual nos dois temas. */
export const Scrim = 'rgba(0, 0, 0, 0.45)';
