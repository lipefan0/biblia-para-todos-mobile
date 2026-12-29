/**
 * Paleta do app. Fica em `lib` (sem imports do React Native) para poder ser testada.
 * Claro = "Papel quente"; Escuro = "Carvão". Nunca branco puro nem preto puro.
 */

export const Colors = {
  light: {
    text: '#222222',
    background: '#F4F1EA',
    /** Cartões, barras e campos (a "superfície"). */
    backgroundElement: '#FAF8F3',
    backgroundSelected: '#EAE4D8',
    textSecondary: '#6B655B',
    accent: '#8B5E34',
    onAccent: '#FAF8F3',
    border: '#E5DFD3',
    danger: '#A3342B',
    /** Versículo em destaque. */
    highlight: '#EFE6D5',
  },
  dark: {
    text: '#E1E4ED',
    background: '#121417',
    backgroundElement: '#1C1F24',
    backgroundSelected: '#262A31',
    textSecondary: '#99A1AF',
    accent: '#D4A359',
    onAccent: '#121417',
    border: '#2B3038',
    danger: '#F0A6A0',
    highlight: '#2A251B',
  },
} as const;

export type ColorScheme = keyof typeof Colors;
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

function channel(hex: string, start: number): number {
  const value = parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}

/** Contraste WCAG entre duas cores `#RRGGBB` (de 1 a 21). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
