/**
 * Medidas do botão flutuante do assistente de estudo (canto inferior direito da leitura).
 * Ficam em `lib` (sem React Native) para serem testadas.
 */

/** Diâmetro do botão. Abaixo dos 44 pt do toque mínimo, por ser discreto; `hitSlop` completa o alvo. */
export const FAB_SIZE = 40;

/** Distância do botão até as bordas direita e de baixo da área de leitura. */
export const FAB_OFFSET = 8;

/** Folga de toque ao redor do botão para chegar aos 44 pt recomendados. */
export const FAB_HIT_SLOP = 4;

/**
 * Espaço extra que a página reserva embaixo (além do respiro normal) para o botão nunca cobrir
 * texto da Bíblia. Se o respiro da página já comporta o botão, não reserva nada.
 */
export function fabReserve(pagePaddingBottom: number): number {
  return Math.max(0, FAB_SIZE + FAB_OFFSET - pagePaddingBottom);
}

/** Fundo translúcido do botão: a superfície do tema com ~94% de opacidade (`#RRGGBB` + alfa `F0`). */
export const FAB_BACKGROUND_ALPHA = 'F0';
