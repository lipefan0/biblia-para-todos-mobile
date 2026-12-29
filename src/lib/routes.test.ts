import { describe, expect, it } from 'vitest';

import { LOGIN_HREF, bookHref, readHref } from './routes';

describe('rota de login', () => {
  it('a conta tem rota própria `/login`, fora da leitura', () => {
    expect(LOGIN_HREF).toBe('/login');
  });
});

describe('rotas com modo de leitura', () => {
  it('sem modo, a rota não leva o parâmetro', () => {
    expect(readHref({ abbrev: 'mc', chapter: 4 })).toEqual({
      pathname: '/read/[abbrev]/[chapter]',
      params: { abbrev: 'mc', chapter: '4' },
    });
  });

  it('com modo, leva o modo (e junto a última página)', () => {
    expect(readHref({ abbrev: 'mc', chapter: 4 }, { mode: 'ideal', lastPage: true })).toEqual({
      pathname: '/read/[abbrev]/[chapter]',
      params: { abbrev: 'mc', chapter: '4', pagina: 'ultima', mode: 'ideal' },
    });
  });

  it('a Busca abre no modo Padrão, com o versículo', () => {
    expect(readHref({ abbrev: 'sl', chapter: 23, verse: 1 }, { mode: 'normal' })).toEqual({
      pathname: '/read/[abbrev]/[chapter]',
      params: { abbrev: 'sl', chapter: '23', verse: '1', mode: 'normal' },
    });
  });

  it('a escolha de capítulo leva o modo adiante', () => {
    expect(bookHref('jo')).toEqual({ pathname: '/livro/[abbrev]', params: { abbrev: 'jo' } });
    expect(bookHref('jo', 'cronologica')).toEqual({ pathname: '/livro/[abbrev]', params: { abbrev: 'jo', mode: 'cronologica' } });
  });
});
