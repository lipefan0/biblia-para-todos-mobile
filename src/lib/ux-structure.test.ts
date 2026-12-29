/**
 * Guardas de estrutura da Fase 3b: lê o código-fonte das telas (`?raw`) para garantir o que os testes
 * de lógica pura não alcançam (a UI não roda em vitest/node).
 */
import { describe, expect, it } from 'vitest';

import appTabs from '../components/app-tabs.tsx?raw';
import studySheet from '../components/study-sheet.tsx?raw';
import readScreen from '../app/read/[abbrev]/[chapter].tsx?raw';
import rootLayout from '../app/_layout.tsx?raw';
import loginScreen from '../app/login.tsx?raw';
import accountTab from '../app/(tabs)/conta.tsx?raw';

describe('aba Conta na navegação principal', () => {
  it('a barra tem Início, Bíblia, Busca e Conta, nessa ordem', () => {
    const names = [...appTabs.matchAll(/NativeTabs\.Trigger name="([a-z]+)"/g)].map((m) => m[1]);
    expect(names).toEqual(['index', 'biblia', 'busca', 'conta']);
    expect(appTabs).toContain('<NativeTabs.Trigger.Label>Conta</NativeTabs.Trigger.Label>');
  });

  it('a aba Conta existe como rota e usa o painel de conta (sem login embutido em outro lugar)', () => {
    expect(accountTab).toContain('<AccountPanel');
  });
});

describe('rota /login', () => {
  it('é uma tela do Stack, e ao entrar volta para a leitura com router.back()', () => {
    expect(rootLayout).toContain('<Stack.Screen name="login"');
    expect(loginScreen).toContain('router.back()');
    expect(loginScreen).toContain('onSignedIn={leave}');
  });
});

describe('estudo sem login embutido', () => {
  it('a folha de estudo não usa o formulário de login nem o botão Sair', () => {
    expect(studySheet).not.toMatch(/AuthForm|auth-form/);
    expect(studySheet).not.toMatch(/signOut|actions\.submit|resetPassword/);
  });

  it('deslogado, a folha mostra o convite e o botão "Entrar na conta" chama onLogin', () => {
    expect(studySheet).toContain('STUDY_LOGIN_INVITE.cta');
    expect(studySheet).toContain('onPress={onLogin}');
  });

  it('a leitura leva o convite para a rota /login (fecha a folha antes)', () => {
    expect(readScreen).toContain('onLogin={goToLogin}');
    expect(readScreen).toMatch(/router\.push\(LOGIN_HREF\)/);
    expect(readScreen).toMatch(/setStudy\(null\);[\s\S]*router\.push\(LOGIN_HREF\)/);
  });
});

describe('botão de estudo na leitura', () => {
  it('"Estudar" saiu da barra superior e o botão flutuante assume (sobre o leitor, com espaço reservado)', () => {
    expect(readScreen).not.toMatch(/label="Estudar"/);
    expect(readScreen).toContain('<StudyFab');
    expect(readScreen).toContain('bottomReserve={fabReserve(');
  });

  it('o toque direto no versículo continua abrindo o estudo daquele versículo', () => {
    expect(readScreen).toContain('onStudyVerse={onStudyVerse}');
    expect(readScreen).toContain('onStudyVerse={openStudy}');
  });
});
