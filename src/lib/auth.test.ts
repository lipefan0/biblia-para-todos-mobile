import { describe, expect, it, vi } from 'vitest';

import {
  GENERIC_AUTH_ERROR,
  authErrorMessage,
  createAuthController,
  isValidEmail,
  validateCredentials,
  type AuthService,
} from './auth';

function fakeService(overrides: Partial<AuthService> = {}): AuthService {
  return {
    onChange: () => () => {},
    signInWithEmail: vi.fn(async () => {}),
    createWithEmail: vi.fn(async () => {}),
    sendPasswordReset: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
    getIdToken: vi.fn(async () => null),
    ...overrides,
  };
}

const firebaseError = (code: string) => Object.assign(new Error(`Firebase: Error (${code}).`), { code });

describe('validação', () => {
  it('e-mail', () => {
    expect(isValidEmail('ana@exemplo.com')).toBe(true);
    expect(isValidEmail(' ana@exemplo.com ')).toBe(true);
    expect(isValidEmail('ana@exemplo')).toBe(false);
    expect(isValidEmail('ana exemplo.com')).toBe(false);
  });

  it('campos vazios e senha curta só no cadastro', () => {
    expect(validateCredentials('', 'x', 'signin')).toBe('Digite seu e-mail.');
    expect(validateCredentials('a@b', 'x', 'signin')).toMatch(/não parece válido/);
    expect(validateCredentials('a@b.com', '', 'signin')).toBe('Digite sua senha.');
    expect(validateCredentials('a@b.com', '12345', 'signin')).toBeNull();
    expect(validateCredentials('a@b.com', '12345', 'signup')).toMatch(/pelo menos 6/);
    expect(validateCredentials('a@b.com', '123456', 'signup')).toBeNull();
  });
});

describe('mensagens de erro em português', () => {
  it.each([
    ['auth/wrong-password', /incorretos/],
    ['auth/invalid-credential', /incorretos/],
    ['auth/user-not-found', /Não encontramos/],
    ['auth/email-already-in-use', /Já existe uma conta/],
    ['auth/weak-password', /fraca/],
    ['auth/too-many-requests', /Muitas tentativas/],
    ['auth/network-request-failed', /Sem conexão/],
    ['auth/operation-not-allowed', /não está disponível/],
    ['auth/popup-closed-by-user', /fechada/],
  ])('%s', (code, pattern) => {
    expect(authErrorMessage(firebaseError(code))).toMatch(pattern);
  });

  it('código desconhecido ou erro estranho vira mensagem genérica, sem vazar o código', () => {
    expect(authErrorMessage(firebaseError('auth/algo-novo'))).toBe(GENERIC_AUTH_ERROR);
    expect(authErrorMessage(new Error('boom'))).toBe(GENERIC_AUTH_ERROR);
    expect(authErrorMessage(undefined)).toBe(GENERIC_AUTH_ERROR);
  });
});

describe('controlador de conta', () => {
  it('entrar: valida antes e chama o serviço com o e-mail sem espaços', async () => {
    const service = fakeService();
    const auth = createAuthController(service);
    expect(await auth.submit('signin', '', 'senha')).toEqual({ ok: false, message: 'Digite seu e-mail.' });
    expect(service.signInWithEmail).not.toHaveBeenCalled();
    expect(await auth.submit('signin', ' ana@exemplo.com ', 'senha123')).toEqual({ ok: true });
    expect(service.signInWithEmail).toHaveBeenCalledWith('ana@exemplo.com', 'senha123');
  });

  it('criar conta usa createWithEmail', async () => {
    const service = fakeService();
    await createAuthController(service).submit('signup', 'ana@exemplo.com', 'senha123');
    expect(service.createWithEmail).toHaveBeenCalledWith('ana@exemplo.com', 'senha123');
    expect(service.signInWithEmail).not.toHaveBeenCalled();
  });

  it('erro do Firebase vira mensagem em português (não lança)', async () => {
    const service = fakeService({ signInWithEmail: vi.fn(async () => Promise.reject(firebaseError('auth/wrong-password'))) });
    expect(await createAuthController(service).submit('signin', 'ana@exemplo.com', 'errada')).toEqual({
      ok: false,
      message: 'E-mail ou senha incorretos.',
    });
  });

  it('esqueci minha senha: exige e-mail válido e confirma o envio', async () => {
    const service = fakeService();
    const auth = createAuthController(service);
    expect((await auth.resetPassword('')).ok).toBe(false);
    expect((await auth.resetPassword('xx')).ok).toBe(false);
    expect(service.sendPasswordReset).not.toHaveBeenCalled();
    const done = await auth.resetPassword('ana@exemplo.com');
    expect(done).toMatchObject({ ok: true });
    expect(done.ok && done.message).toMatch(/link/);
    expect(service.sendPasswordReset).toHaveBeenCalledWith('ana@exemplo.com');
  });

  it('Google: sem suporte (celular/Expo Go) degrada com aviso; com suporte chama o serviço', async () => {
    expect(await createAuthController(fakeService()).google()).toMatchObject({ ok: false, message: expect.stringMatching(/web/) });
    const signInWithGoogle = vi.fn(async () => {});
    expect(await createAuthController(fakeService({ signInWithGoogle })).google()).toEqual({ ok: true });
    expect(signInWithGoogle).toHaveBeenCalled();
  });

  it('sair', async () => {
    const service = fakeService();
    expect(await createAuthController(service).signOut()).toEqual({ ok: true });
    expect(service.signOut).toHaveBeenCalled();
  });
});
