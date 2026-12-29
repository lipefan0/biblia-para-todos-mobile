/**
 * O pacote `firebase/auth` só declara `getReactNativePersistence` nos tipos da versão de celular,
 * mas o código do celular (Metro) a exporta de verdade. Declaramos aqui para o TypeScript enxergar.
 */
import type { Persistence } from 'firebase/auth';

declare module 'firebase/auth' {
  /** Guarda a sessão num armazenamento do estilo AsyncStorage. */
  export function getReactNativePersistence(storage: {
    getItem: (key: string) => Promise<string | null>;
    setItem: (key: string, value: string) => Promise<void>;
    removeItem: (key: string) => Promise<void>;
  }): Persistence;
}
