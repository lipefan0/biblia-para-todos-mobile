import { describe, expect, it } from 'vitest';

import type { Book } from '../types/bible';
import { chaptersLabel, filterBooks, findBook, formatReference, normalizeText } from './books';
import {
  chapterNumbers,
  clampChapter,
  nextChapter,
  parseChapterParam,
  parseVerseParam,
  previousChapter,
} from './chapters';
import {
  DEFAULT_SETTINGS,
  FONT_SCALES,
  fontScale,
  parseStoredSettings,
  serializeSettings,
  stepFontIndex,
} from './reader-settings';
import { MIN_SEARCH_LENGTH, isSearchTermValid, normalizeSearchTerm, occurrenceLabel } from './search';
import {
  DEFAULT_VERSION,
  groupVersions,
  isPortugueseVersion,
  sanitizeVersion,
  versionCode,
  versionLabel,
} from './versions';

const livros: Book[] = [
  { abbrev: 'gn', name: 'Gênesis', testament: 'VT', chapters: 50 },
  { abbrev: 'sl', name: 'Salmos', testament: 'VT', chapters: 150 },
  { abbrev: 'jo', name: 'João', testament: 'NT', chapters: 21 },
  { abbrev: 'ob', name: 'Obadias', testament: 'VT', chapters: 1 },
];

describe('versões', () => {
  it('a versão padrão é a NVI', () => {
    expect(DEFAULT_VERSION).toBe('nvi');
  });

  it('rótulos amigáveis para as versões em português e só a sigla para as outras', () => {
    expect(versionLabel('nvi')).toBe('NVI · Nova Versão Internacional');
    expect(versionLabel('ntlh')).toBe('NTLH · Nova Tradução na Linguagem de Hoje');
    expect(versionLabel('kjv')).toBe('KJV');
    expect(versionCode('acf')).toBe('ACF');
    expect(isPortugueseVersion('mens')).toBe(true);
    expect(isPortugueseVersion('kjv')).toBe(false);
  });

  it('separa português em destaque (na ordem do app) dos outros idiomas (em ordem alfabética)', () => {
    const grupos = groupVersions([
      { version: 'kjv', verses: 1 },
      { version: 'acf', verses: 1 },
      { version: 'cuv', verses: 1 },
      { version: 'nvi', verses: 1 },
      { version: 'aa', verses: 1 },
    ]);
    expect(grupos.portuguese.map((v) => v.code)).toEqual(['nvi', 'acf', 'aa']);
    expect(grupos.others.map((v) => v.code)).toEqual(['cuv', 'kjv']);
  });

  it('versão de português que a API não lista fica de fora', () => {
    expect(groupVersions([{ version: 'nvi', verses: 1 }]).portuguese.map((v) => v.code)).toEqual(['nvi']);
  });

  it('sanitizeVersion cai na NVI com valor inválido ou fora da lista', () => {
    expect(sanitizeVersion(undefined)).toBe('nvi');
    expect(sanitizeVersion('')).toBe('nvi');
    expect(sanitizeVersion(42)).toBe('nvi');
    expect(sanitizeVersion('../x')).toBe('nvi');
    expect(sanitizeVersion('ACF')).toBe('acf');
    expect(sanitizeVersion('kjv', [{ version: 'nvi', verses: 1 }])).toBe('nvi');
    expect(sanitizeVersion('kjv', [{ version: 'kjv', verses: 1 }])).toBe('kjv');
  });
});

describe('navegação de capítulos', () => {
  it('anterior e próximo respeitam 1..total', () => {
    expect(previousChapter(1)).toBeNull();
    expect(previousChapter(2)).toBe(1);
    expect(nextChapter(50, 50)).toBeNull();
    expect(nextChapter(49, 50)).toBe(50);
    expect(nextChapter(1, 1)).toBeNull();
  });

  it('clampChapter mantém o capítulo dentro dos limites', () => {
    expect(clampChapter(0, 10)).toBe(1);
    expect(clampChapter(11, 10)).toBe(10);
    expect(clampChapter(5.9, 10)).toBe(5);
    expect(clampChapter(Number.NaN, 10)).toBe(1);
  });

  it('parseChapterParam só aceita inteiro dentro dos limites', () => {
    expect(parseChapterParam('3', 21)).toBe(3);
    expect(parseChapterParam(['3', '4'], 21)).toBe(3);
    expect(parseChapterParam('0', 21)).toBeNull();
    expect(parseChapterParam('22', 21)).toBeNull();
    expect(parseChapterParam('abc', 21)).toBeNull();
    expect(parseChapterParam('1.5', 21)).toBeNull();
    expect(parseChapterParam('-1', 21)).toBeNull();
    expect(parseChapterParam(undefined, 21)).toBeNull();
  });

  it('parseVerseParam é opcional', () => {
    expect(parseVerseParam('16')).toBe(16);
    expect(parseVerseParam('0')).toBeUndefined();
    expect(parseVerseParam('x')).toBeUndefined();
    expect(parseVerseParam(undefined)).toBeUndefined();
  });

  it('chapterNumbers monta a grade de capítulos', () => {
    expect(chapterNumbers(3)).toEqual([1, 2, 3]);
    expect(chapterNumbers(0)).toEqual([]);
  });
});

describe('livros', () => {
  it('filtra por testamento', () => {
    expect(filterBooks(livros, 'all', '').map((b) => b.abbrev)).toEqual(['gn', 'sl', 'jo', 'ob']);
    expect(filterBooks(livros, 'VT', '').map((b) => b.abbrev)).toEqual(['gn', 'sl', 'ob']);
    expect(filterBooks(livros, 'NT', '').map((b) => b.abbrev)).toEqual(['jo']);
  });

  it('busca por nome sem se importar com acento ou maiúscula', () => {
    expect(filterBooks(livros, 'all', 'genesis').map((b) => b.abbrev)).toEqual(['gn']);
    expect(filterBooks(livros, 'all', 'JOAO').map((b) => b.abbrev)).toEqual(['jo']);
    expect(filterBooks(livros, 'NT', 'sal')).toEqual([]);
    expect(filterBooks(livros, 'VT', ' sal ').map((b) => b.abbrev)).toEqual(['sl']);
  });

  it('normalizeText, findBook, referências e rótulo de capítulos', () => {
    expect(normalizeText('  Êxodo ')).toBe('exodo');
    expect(findBook(livros, 'jo')?.name).toBe('João');
    expect(findBook(livros, 'zz')).toBeUndefined();
    expect(formatReference('João', 3)).toBe('João 3');
    expect(formatReference('João', 3, 16)).toBe('João 3:16');
    expect(chaptersLabel(1)).toBe('1 capítulo');
    expect(chaptersLabel(150)).toBe('150 capítulos');
  });
});

describe('busca', () => {
  it('exige pelo menos 2 caracteres depois de limpar os espaços', () => {
    expect(MIN_SEARCH_LENGTH).toBe(2);
    expect(isSearchTermValid('')).toBe(false);
    expect(isSearchTermValid(' a ')).toBe(false);
    expect(isSearchTermValid('am')).toBe(true);
    expect(isSearchTermValid('   amor   ')).toBe(true);
  });

  it('normaliza espaços e rotula a quantidade de ocorrências', () => {
    expect(normalizeSearchTerm('  Deus   é   amor ')).toBe('Deus é amor');
    expect(occurrenceLabel(0)).toBe('Nenhum versículo encontrado');
    expect(occurrenceLabel(1)).toBe('1 ocorrência');
    expect(occurrenceLabel(499)).toBe('499 ocorrências');
  });
});

describe('configurações de leitura', () => {
  it('A-, padrão e A+ ficam dentro dos limites', () => {
    expect(stepFontIndex(1, 1)).toBe(2);
    expect(stepFontIndex(1, -1)).toBe(0);
    expect(stepFontIndex(0, -1)).toBe(0);
    expect(stepFontIndex(FONT_SCALES.length - 1, 1)).toBe(FONT_SCALES.length - 1);
    expect(stepFontIndex(4, 0)).toBe(1);
    expect(fontScale(1)).toBe(1);
    expect(fontScale(99)).toBe(FONT_SCALES[FONT_SCALES.length - 1]);
  });

  it('guarda e lê de volta; lixo vira o padrão', () => {
    const salvo = serializeSettings({ version: 'acf', fontIndex: 3 });
    expect(parseStoredSettings(salvo)).toEqual({ version: 'acf', fontIndex: 3 });
    expect(parseStoredSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseStoredSettings('{nao e json')).toEqual(DEFAULT_SETTINGS);
    expect(parseStoredSettings('42')).toEqual(DEFAULT_SETTINGS);
    expect(parseStoredSettings('{"version":"../x","fontIndex":99}')).toEqual({ version: 'nvi', fontIndex: 4 });
    expect(parseStoredSettings('{"version":"kjv"}')).toEqual({ version: 'kjv', fontIndex: 1 });
  });
});
