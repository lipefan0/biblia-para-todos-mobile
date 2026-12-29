/**
 * Estado da conta (quem está logado), fora do React, para o `AuthProvider` ler com `useSyncExternalStore`.
 * O Firebase só inicia quando alguém se inscreve (no cliente, depois da primeira tela): a versão web
 * é renderizada no servidor e lá o estado fica sempre no valor inicial.
 */
import type { AuthService, AuthUser } from '@/lib/auth';

import { createFirebaseAuthService } from './firebase-auth';

export type AuthState = {
  /** O login está configurado neste build? */
  available: boolean;
  /** Já sabemos se há sessão guardada? */
  ready: boolean;
  user: AuthUser | null;
  service: AuthService | null;
};

export const INITIAL_AUTH_STATE: AuthState = { available: false, ready: false, user: null, service: null };

let state: AuthState = INITIAL_AUTH_STATE;
let started = false;
const listeners = new Set<() => void>();

function publish(next: AuthState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function start() {
  if (started) return;
  started = true;
  let service: AuthService | null = null;
  try {
    service = createFirebaseAuthService();
  } catch {
    service = null;
  }
  if (!service) {
    publish({ available: false, ready: true, user: null, service: null });
    return;
  }
  const active = service;
  state = { available: true, ready: false, user: null, service: active };
  active.onChange((user) => publish({ available: true, ready: true, user, service: active }));
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
  };
}

export const getAuthState = () => state;
export const getServerAuthState = () => INITIAL_AUTH_STATE;
