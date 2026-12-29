/**
 * Login com o Firebase Auth (SDK Web, também usado no Expo Go), implementando `AuthService`.
 *
 * - Sessão guardada no AsyncStorage (no celular); na web, no armazenamento do navegador.
 * - Só inicia no cliente, depois que a tela abriu (a versão web é renderizada no servidor).
 * - Sem as variáveis `EXPO_PUBLIC_FIREBASE_*`, `createFirebaseAuthService()` devolve `null`
 *   e o app mostra "login indisponível", sem afetar a leitura.
 * - "Continuar com o Google" existe só na web (popup). No Expo Go não funciona sem build próprio.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  getReactNativePersistence,
  GoogleAuthProvider,
  initializeAuth,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';
import { Platform } from 'react-native';

import type { AuthService, AuthUser } from '@/lib/auth';
import { readFirebaseConfig } from '@/lib/firebase-config';

/** Lê as variáveis literalmente, para o Expo trocá-las pelo valor na hora do build. */
export function firebaseConfigFromEnv() {
  return readFirebaseConfig({
    EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  });
}

function toUser(user: { uid: string; email: string | null } | null): AuthUser | null {
  return user ? { uid: user.uid, email: user.email } : null;
}

function startAuth(app: FirebaseApp): Auth {
  if (Platform.OS === 'web') return getAuth(app);
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    // Já iniciado (recarga rápida em desenvolvimento).
    return getAuth(app);
  }
}

export function createFirebaseAuthService(): AuthService | null {
  const config = firebaseConfigFromEnv();
  if (!config) return null;

  const app = getApps().length > 0 ? getApp() : initializeApp(config);
  const auth = startAuth(app);

  const service: AuthService = {
    onChange(listener) {
      return onIdTokenChanged(auth, (user) => listener(toUser(user)));
    },
    async signInWithEmail(email, password) {
      await signInWithEmailAndPassword(auth, email, password);
    },
    async createWithEmail(email, password) {
      await createUserWithEmailAndPassword(auth, email, password);
    },
    async sendPasswordReset(email) {
      auth.languageCode = 'pt-BR';
      await sendPasswordResetEmail(auth, email);
    },
    async signOut() {
      await firebaseSignOut(auth);
    },
    async getIdToken(forceRefresh = false) {
      const user = auth.currentUser;
      return user ? user.getIdToken(forceRefresh) : null;
    },
  };

  if (Platform.OS === 'web') {
    service.signInWithGoogle = async () => {
      await signInWithPopup(auth, new GoogleAuthProvider());
    };
  }
  return service;
}
