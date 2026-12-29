import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';
import type { ColorScheme } from '@/lib/palette';
import {
  loadThemePreference,
  resolveScheme,
  saveThemePreference,
  toggleScheme,
  type ThemePreference,
} from '@/lib/theme';

type ThemePreferenceValue = {
  /** Escolha do usuário; `null` = seguir o aparelho. */
  preference: ThemePreference;
  /** Tema em uso agora (já resolvido). */
  scheme: ColorScheme;
  setPreference: (preference: ThemePreference) => void;
  /** Troca entre claro e escuro com um toque. */
  toggle: () => void;
};

const ThemePreferenceContext = createContext<ThemePreferenceValue | null>(null);

/** Tema claro/escuro: a escolha fica guardada no aparelho; sem escolha, vale o tema do sistema. */
export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    loadThemePreference(AsyncStorage).then((stored) => {
      if (!active) return;
      setPreference(stored);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    void saveThemePreference(AsyncStorage, preference);
  }, [loaded, preference]);

  const scheme = resolveScheme(preference, system);

  // Faz o resto do sistema (menus, diálogos, teclado) seguir a escolha; sem escolha, volta ao tema do aparelho.
  useEffect(() => {
    if (!loaded || Platform.OS === 'web') return;
    Appearance.setColorScheme(preference ?? 'auto');
  }, [loaded, preference]);

  const toggle = useCallback(() => {
    setPreference(toggleScheme(scheme));
  }, [scheme]);

  const value = useMemo<ThemePreferenceValue>(
    () => ({ preference, scheme, setPreference, toggle }),
    [preference, scheme, toggle],
  );

  if (!loaded) return null;
  return <ThemePreferenceContext.Provider value={value}>{children}</ThemePreferenceContext.Provider>;
}

export function useThemePreference(): ThemePreferenceValue {
  const value = useContext(ThemePreferenceContext);
  if (!value) throw new Error('useThemePreference precisa estar dentro de ThemePreferenceProvider.');
  return value;
}

/** Tema em uso; sem o provider (ex.: testes de tela), cai no tema do sistema. */
export function useActiveScheme(): ColorScheme {
  const value = useContext(ThemePreferenceContext);
  const system = useColorScheme();
  return value ? value.scheme : resolveScheme(null, system);
}
