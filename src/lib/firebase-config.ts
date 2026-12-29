/**
 * Configuração do Firebase (projeto da API própria), lida de variáveis `EXPO_PUBLIC_FIREBASE_*`.
 * Nada vem fixo no código: sem as variáveis o login fica indisponível e a leitura segue normal.
 * (As chaves do Firebase Web identificam o projeto, não são segredo, mas ficam fora do repositório.)
 */
export type FirebaseConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
};

export type FirebaseEnv = {
  EXPO_PUBLIC_FIREBASE_API_KEY?: string;
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?: string;
  EXPO_PUBLIC_FIREBASE_PROJECT_ID?: string;
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?: string;
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?: string;
  EXPO_PUBLIC_FIREBASE_APP_ID?: string;
};

/** Devolve a configuração completa, ou `null` se faltar a chave, o domínio, o projeto ou o app. */
export function readFirebaseConfig(env: FirebaseEnv): FirebaseConfig | null {
  const clean = (value: string | undefined) => (value ?? '').trim();
  const apiKey = clean(env.EXPO_PUBLIC_FIREBASE_API_KEY);
  const authDomain = clean(env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN);
  const projectId = clean(env.EXPO_PUBLIC_FIREBASE_PROJECT_ID);
  const appId = clean(env.EXPO_PUBLIC_FIREBASE_APP_ID);
  if (!apiKey || !authDomain || !projectId || !appId) return null;
  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    storageBucket: clean(env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET),
    messagingSenderId: clean(env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
  };
}
