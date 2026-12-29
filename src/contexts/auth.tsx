import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';

import { createAuthController, type AuthController, type AuthUser } from '@/lib/auth';
import { getAuthState, getServerAuthState, subscribeAuth } from '@/services/auth-store';

type AuthValue = {
  /** O login está configurado neste build? (variáveis `EXPO_PUBLIC_FIREBASE_*`) */
  available: boolean;
  /** Ainda descobrindo se já havia sessão guardada. */
  loading: boolean;
  user: AuthUser | null;
  /** Há entrada com o Google (só na web). */
  googleAvailable: boolean;
  actions: AuthController;
  /** ID Token atual para a API de estudo (`null` = sem login). */
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
};

const AuthContext = createContext<AuthValue | null>(null);

const UNAVAILABLE = new Error('login indisponível');

/** Controlador usado quando o login não está configurado: toda ação responde com um aviso claro. */
const unavailableActions = createAuthController({
  onChange: () => () => {},
  signInWithEmail: () => Promise.reject(UNAVAILABLE),
  createWithEmail: () => Promise.reject(UNAVAILABLE),
  sendPasswordReset: () => Promise.reject(UNAVAILABLE),
  signOut: () => Promise.resolve(),
  getIdToken: () => Promise.resolve(null),
});

/**
 * Conta opcional. A leitura da Bíblia nunca depende disto: sem login (ou sem configuração) o app
 * funciona igual.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribeAuth, getAuthState, getServerAuthState);

  const value = useMemo<AuthValue>(() => {
    const { service } = state;
    return {
      available: state.available,
      loading: !state.ready,
      user: state.user,
      googleAvailable: !!service?.signInWithGoogle,
      actions: service ? createAuthController(service) : unavailableActions,
      getIdToken: (forceRefresh) => (service ? service.getIdToken(forceRefresh) : Promise.resolve(null)),
    };
  }, [state]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth precisa estar dentro de AuthProvider.');
  return value;
}
