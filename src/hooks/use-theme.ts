/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { Colors } from '@/constants/theme';
import { useActiveScheme } from '@/contexts/theme-preference';

/** Cores do tema em uso (escolha do usuário ou, sem escolha, o tema do aparelho). */
export function useTheme() {
  return Colors[useActiveScheme()];
}
