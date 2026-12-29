/**
 * Regras da conta, sem React nem Firebase: validação dos campos, mensagens de erro em português e
 * um controlador que conversa com um `AuthService` (o de verdade usa o Firebase; os testes usam um falso).
 */

export type AuthUser = { uid: string; email: string | null };

export type AuthService = {
  /** Avisa quando a pessoa entra ou sai. Devolve a função que cancela o aviso. */
  onChange: (listener: (user: AuthUser | null) => void) => () => void;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  createWithEmail: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signInWithGoogle?: () => Promise<void>;
  signOut: () => Promise<void>;
  /** ID Token atual (`null` se não há login). `forceRefresh` pede um novo. */
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
};

export const MIN_PASSWORD_LENGTH = 6;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export type AuthMode = 'signin' | 'signup';

/** Confere os campos antes de chamar o servidor. `null` = tudo certo. */
export function validateCredentials(email: string, password: string, mode: AuthMode): string | null {
  if (email.trim() === '') return 'Digite seu e-mail.';
  if (!isValidEmail(email)) return 'Esse e-mail não parece válido. Confira e tente de novo.';
  if (password === '') return 'Digite sua senha.';
  if (mode === 'signup' && password.length < MIN_PASSWORD_LENGTH) {
    return `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  return null;
}

const MESSAGES: Record<string, string> = {
  'auth/invalid-email': 'Esse e-mail não parece válido. Confira e tente de novo.',
  'auth/missing-email': 'Digite seu e-mail.',
  'auth/missing-password': 'Digite sua senha.',
  'auth/user-not-found': 'Não encontramos uma conta com esse e-mail. Que tal criar uma?',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/invalid-login-credentials': 'E-mail ou senha incorretos.',
  'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Entre, ou use "Esqueci minha senha".',
  'auth/weak-password': `A senha é fraca. Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
  'auth/too-many-requests': 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.',
  'auth/network-request-failed': 'Sem conexão com a internet. Confira a rede e tente de novo.',
  'auth/user-disabled': 'Essa conta está desativada.',
  'auth/operation-not-allowed': 'Esse tipo de login ainda não está disponível. Use e-mail e senha.',
  'auth/popup-closed-by-user': 'A janela do Google foi fechada antes de terminar. Tente de novo.',
  'auth/cancelled-popup-request': 'A janela do Google foi fechada antes de terminar. Tente de novo.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere pop-ups para este site e tente de novo.',
  'auth/unauthorized-domain': 'Este endereço não está autorizado para entrar com o Google.',
  'auth/account-exists-with-different-credential': 'Já existe uma conta com esse e-mail usando outro método de entrada.',
  'auth/requires-recent-login': 'Por segurança, entre de novo para continuar.',
  'auth/internal-error': 'Algo deu errado do nosso lado. Tente de novo em instantes.',
};

export const GENERIC_AUTH_ERROR = 'Não foi possível concluir agora. Tente de novo em instantes.';

/** Traduz o erro do Firebase (`error.code`) para uma frase em português. */
export function authErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String((error as { code: unknown }).code) : '';
  return MESSAGES[code] ?? GENERIC_AUTH_ERROR;
}

export type AuthResult = { ok: true; message?: string } | { ok: false; message: string };

/** Ações da conta. Sempre devolvem um resultado (nunca lançam), prontas para a tela mostrar. */
export function createAuthController(service: AuthService) {
  async function run(action: () => Promise<void>, okMessage?: string): Promise<AuthResult> {
    try {
      await action();
      return okMessage ? { ok: true, message: okMessage } : { ok: true };
    } catch (error) {
      return { ok: false, message: authErrorMessage(error) };
    }
  }

  return {
    async submit(mode: AuthMode, email: string, password: string): Promise<AuthResult> {
      const problem = validateCredentials(email, password, mode);
      if (problem) return { ok: false, message: problem };
      const address = email.trim();
      return run(() =>
        mode === 'signup' ? service.createWithEmail(address, password) : service.signInWithEmail(address, password),
      );
    },

    async resetPassword(email: string): Promise<AuthResult> {
      if (email.trim() === '') return { ok: false, message: 'Digite seu e-mail para receber o link de nova senha.' };
      if (!isValidEmail(email)) return { ok: false, message: 'Esse e-mail não parece válido. Confira e tente de novo.' };
      return run(
        () => service.sendPasswordReset(email.trim()),
        'Enviamos um link para criar uma nova senha. Confira também a caixa de spam.',
      );
    },

    async google(): Promise<AuthResult> {
      const signIn = service.signInWithGoogle;
      if (!signIn) return { ok: false, message: 'Entrar com o Google só está disponível na versão web.' };
      return run(() => signIn());
    },

    signOut(): Promise<AuthResult> {
      return run(() => service.signOut());
    },
  };
}

export type AuthController = ReturnType<typeof createAuthController>;
