import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  fontScale,
  parseStoredSettings,
  serializeSettings,
  stepFontIndex,
  type ReaderSettings,
} from '@/lib/reader-settings';
import { sanitizeVersion } from '@/lib/versions';

type ReaderSettingsValue = {
  /** Código da versão ativa, ex.: `nvi`. */
  version: string;
  setVersion: (code: string) => void;
  fontIndex: number;
  /** Multiplicador do tamanho do texto (1 = padrão). */
  fontScale: number;
  /** `-1` = A-, `0` = padrão, `1` = A+. */
  changeFont: (direction: -1 | 0 | 1) => void;
};

const ReaderSettingsContext = createContext<ReaderSettingsValue | null>(null);

/** Versão e tamanho da fonte, guardados no aparelho (AsyncStorage, que já vem no Expo Go). */
export function ReaderSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ReaderSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(SETTINGS_STORAGE_KEY)
      .then((raw) => {
        if (active) setSettings(parseStoredSettings(raw));
      })
      .catch(() => {
        // sem armazenamento: segue com o padrão
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(SETTINGS_STORAGE_KEY, serializeSettings(settings)).catch(() => {
      // não conseguiu guardar: a escolha vale só nesta sessão
    });
  }, [loaded, settings]);

  const setVersion = useCallback((code: string) => {
    setSettings((current) => ({ ...current, version: sanitizeVersion(code) }));
  }, []);

  const changeFont = useCallback((direction: -1 | 0 | 1) => {
    setSettings((current) => ({ ...current, fontIndex: stepFontIndex(current.fontIndex, direction) }));
  }, []);

  const value = useMemo<ReaderSettingsValue>(
    () => ({
      version: settings.version,
      setVersion,
      fontIndex: settings.fontIndex,
      fontScale: fontScale(settings.fontIndex),
      changeFont,
    }),
    [settings, setVersion, changeFont],
  );

  if (!loaded) return null;
  return <ReaderSettingsContext.Provider value={value}>{children}</ReaderSettingsContext.Provider>;
}

export function useReaderSettings(): ReaderSettingsValue {
  const value = useContext(ReaderSettingsContext);
  if (!value) throw new Error('useReaderSettings precisa estar dentro de ReaderSettingsProvider.');
  return value;
}
