import { describe, expect, it } from 'vitest';

import { readFirebaseConfig } from './firebase-config';

const FULL = {
  EXPO_PUBLIC_FIREBASE_API_KEY: 'chave-de-teste',
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'projeto.firebaseapp.com',
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'projeto',
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: 'projeto.firebasestorage.app',
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '123',
  EXPO_PUBLIC_FIREBASE_APP_ID: '1:123:web:abc',
};

describe('readFirebaseConfig', () => {
  it('monta a configuração quando tudo está preenchido', () => {
    expect(readFirebaseConfig(FULL)).toEqual({
      apiKey: 'chave-de-teste',
      authDomain: 'projeto.firebaseapp.com',
      projectId: 'projeto',
      storageBucket: 'projeto.firebasestorage.app',
      messagingSenderId: '123',
      appId: '1:123:web:abc',
    });
  });

  it('sem ambiente (ou vazio): null — o login fica indisponível', () => {
    expect(readFirebaseConfig({})).toBeNull();
    expect(readFirebaseConfig({ ...FULL, EXPO_PUBLIC_FIREBASE_API_KEY: '' })).toBeNull();
    expect(readFirebaseConfig({ ...FULL, EXPO_PUBLIC_FIREBASE_API_KEY: '   ' })).toBeNull();
    expect(readFirebaseConfig({ ...FULL, EXPO_PUBLIC_FIREBASE_APP_ID: undefined })).toBeNull();
  });

  it('bucket e sender são opcionais para o login', () => {
    const config = readFirebaseConfig({ ...FULL, EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: undefined, EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '' });
    expect(config).not.toBeNull();
    expect(config?.storageBucket).toBe('');
  });
});
