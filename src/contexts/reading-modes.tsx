import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { ReadingModeId } from '@/lib/reading-modes';
import {
  createInitialState,
  isChapterRead,
  loadReadingModes,
  recordPosition as recordPositionIn,
  resetMode as resetModeIn,
  saveReadingModes,
  setActiveMode as setActiveModeIn,
  setChapterRead,
  type ChapterRef,
  type ModeProgress,
  type ReadingModesState,
} from '@/lib/reading-progress';

type ReadingModesValue = {
  activeMode: ReadingModeId;
  setActiveMode: (mode: ReadingModeId) => void;
  /** Progresso de um modo. Cada modo tem o seu, separado dos outros. */
  progressOf: (mode: ReadingModeId) => ModeProgress;
  isRead: (mode: ReadingModeId, ref: ChapterRef) => boolean;
  /** Guarda onde o usuário está, só no modo indicado. */
  recordPosition: (mode: ReadingModeId, ref: ChapterRef) => void;
  /** Marca ou desmarca o capítulo como lido, só no modo indicado. */
  setRead: (mode: ReadingModeId, ref: ChapterRef, read: boolean) => void;
  /** Zera só o modo indicado. */
  resetMode: (mode: ReadingModeId) => void;
};

const ReadingModesContext = createContext<ReadingModesValue | null>(null);

type Store = { state: ReadingModesState; /** Muda a cada ação do usuário; só então guardamos. */ revision: number };

/** Modo ativo e progresso por modo, guardados no aparelho (AsyncStorage). Funciona sem internet. */
export function ReadingModesProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store>({ state: createInitialState(), revision: 0 });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    loadReadingModes(AsyncStorage).then((state) => {
      if (!active) return;
      setStore((current) => (current.revision === 0 ? { state, revision: 0 } : current));
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Só guarda depois de uma ação do usuário: ler o aparelho nunca reescreve o que estava lá.
  useEffect(() => {
    if (store.revision > 0) void saveReadingModes(AsyncStorage, store.state);
  }, [store]);

  const update = useCallback((change: (state: ReadingModesState) => ReadingModesState) => {
    setStore((current) => {
      const next = change(current.state);
      return next === current.state ? current : { state: next, revision: current.revision + 1 };
    });
  }, []);

  const value = useMemo<ReadingModesValue>(
    () => ({
      activeMode: store.state.activeMode,
      setActiveMode: (mode) => update((state) => setActiveModeIn(state, mode)),
      progressOf: (mode) => store.state.progressByMode[mode],
      isRead: (mode, ref) => isChapterRead(store.state, mode, ref),
      recordPosition: (mode, ref) => update((state) => recordPositionIn(state, mode, ref)),
      setRead: (mode, ref, read) => update((state) => setChapterRead(state, mode, ref, read)),
      resetMode: (mode) => update((state) => resetModeIn(state, mode)),
    }),
    [store.state, update],
  );

  if (!loaded) return null;
  return <ReadingModesContext.Provider value={value}>{children}</ReadingModesContext.Provider>;
}

export function useReadingModes(): ReadingModesValue {
  const value = useContext(ReadingModesContext);
  if (!value) throw new Error('useReadingModes precisa estar dentro de ReadingModesProvider.');
  return value;
}
