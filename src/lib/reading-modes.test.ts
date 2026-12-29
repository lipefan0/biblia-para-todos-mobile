import { describe, expect, it } from 'vitest';

import { CANON, CANON_ORDER, TOTAL_CHAPTERS, chaptersOfBook, correctChapterCount, bookNameOf } from './canon';
import {
  MODE_GROUPS,
  MODE_INFO,
  MODE_OPTIONS,
  READING_MODE_IDS,
  adjacentReference,
  edgeLabel,
  groupLabel,
  isReadingMode,
  modeOrder,
  nextBookOf,
  parseModeParam,
  positionLabel,
  progressOfGroup,
  progressOfMode,
  resumeReference,
  startReference,
} from './reading-modes';

const ORDER_CRONOLOGICA = [
  'gn', 'job',
  'ex', 'lv', 'nm', 'dt',
  'js', 'jz', 'rt',
  '1sm', '2sm', 'sl', '1cr', 'pv', 'ct', 'ec',
  '1rs', '2rs', '2cr', 'ob', 'jl', 'jn', 'am', 'os', 'is', 'mq', 'na', 'sf', 'hc', 'jr',
  'lm', 'ez', 'dn',
  'ed', 'ag', 'zc', 'et', 'ne', 'ml',
  'mc', 'mt', 'lc', 'jo',
  'at',
  'tg', 'gl', '1ts', '2ts', '1co', '2co', 'rm', 'ef', 'cl', 'fm', 'fp', '1tm', 'tt', '1pe', '2pe', '2tm',
  'hb', 'jd', '1jo', '2jo', '3jo', 'ap',
];

const ORDER_IDEAL = [
  'mc', 'jo', 'lc',
  'at', 'tg', 'fp', 'ef', 'cl', '1jo', 'rm',
  'sl', 'pv', 'ec', 'ct',
  'gn', 'ex', 'js', 'jz', 'rt', '1sm', '2sm', '1rs', '2rs', 'ed', 'ne', 'et',
  'mt', 'gl', '1co', '2co', '1ts', '2ts', '1tm', '2tm', 'tt', 'fm', '1pe', '2pe', '2jo', '3jo', 'jd',
  'lv', 'nm', 'dt', '1cr', '2cr', 'job', 'is', 'jr', 'lm', 'ez', 'dn', 'os', 'jl', 'am', 'ob', 'jn', 'mq', 'na',
  'hc', 'sf', 'ag', 'zc', 'ml', 'hb', 'ap',
];

describe('canon', () => {
  it('tem 66 livros únicos e 1189 capítulos', () => {
    expect(CANON).toHaveLength(66);
    expect(new Set(CANON_ORDER).size).toBe(66);
    expect(TOTAL_CHAPTERS).toBe(1189);
  });

  it('corrige a contagem de Tito e Filemom, que a API informa errada', () => {
    expect(chaptersOfBook('tt')).toBe(3);
    expect(chaptersOfBook('fm')).toBe(1);
    expect(correctChapterCount('tt', 2)).toBe(3);
    expect(correctChapterCount('fm', 4)).toBe(1);
    expect(correctChapterCount('gn', 50)).toBe(50);
  });

  it('usa "job" para Jó (não "jo", que é João)', () => {
    expect(CANON_ORDER).toContain('job');
    expect(bookNameOf('job')).toBe('Jó');
    expect(bookNameOf('jo')).toBe('João');
  });

  it('nome do livro: API primeiro, depois a tabela, depois a sigla', () => {
    expect(bookNameOf('gn', [{ abbrev: 'gn', name: 'Gênesis (API)' }])).toBe('Gênesis (API)');
    expect(bookNameOf('zz')).toBe('zz');
  });
});

describe('modos de leitura: ordem dos livros', () => {
  it.each(READING_MODE_IDS)('modo %s tem exatamente os 66 livros, sem repetir', (mode) => {
    const order = modeOrder(mode);
    expect(order).toHaveLength(66);
    expect(new Set(order).size).toBe(66);
    expect([...order].sort()).toEqual([...CANON_ORDER].sort());
  });

  it('o Padrão segue a ordem canônica', () => {
    expect(modeOrder('normal')).toEqual(CANON_ORDER);
  });

  it('a Cronológica segue a ordem do roteiro', () => {
    expect(modeOrder('cronologica')).toEqual(ORDER_CRONOLOGICA);
  });

  it('a Ideal segue a ordem do roteiro', () => {
    expect(modeOrder('ideal')).toEqual(ORDER_IDEAL);
  });

  it('a Cronológica tem 11 épocas e a Ideal 6 etapas, com os tamanhos do roteiro', () => {
    expect(MODE_GROUPS.cronologica.map((g) => g.books.length)).toEqual([2, 4, 3, 7, 14, 3, 6, 4, 1, 16, 6]);
    expect(MODE_GROUPS.ideal.map((g) => g.books.length)).toEqual([3, 7, 4, 12, 15, 25]);
    for (const mode of READING_MODE_IDS) {
      for (const group of MODE_GROUPS[mode]) {
        expect(group.title).not.toBe('');
        expect(group.description).not.toBe('');
      }
    }
  });

  it('rótulos', () => {
    expect(MODE_OPTIONS.map((o) => o.label)).toEqual(['Padrão', 'Cronológica', 'Ideal']);
    expect(MODE_INFO.ideal.fullLabel).toBe('Modo Ideal');
    expect(groupLabel('ideal', 'mc')).toBe('Etapa 1');
    expect(groupLabel('cronologica', 'ap')).toBe('Época 11');
    expect(groupLabel('normal', 'gn')).toBe('');
  });
});

describe('virada de livro e pontas', () => {
  it('Marcos 16 vai para João 1 no Ideal e para Lucas 1 no Padrão', () => {
    expect(adjacentReference('ideal', { abbrev: 'mc', chapter: 16 }, 'next')).toEqual({ abbrev: 'jo', chapter: 1 });
    expect(adjacentReference('normal', { abbrev: 'mc', chapter: 16 }, 'next')).toEqual({ abbrev: 'lc', chapter: 1 });
    expect(adjacentReference('cronologica', { abbrev: 'mc', chapter: 16 }, 'next')).toEqual({ abbrev: 'mt', chapter: 1 });
  });

  it('voltar do capítulo 1 abre o último capítulo do livro anterior do modo', () => {
    expect(adjacentReference('ideal', { abbrev: 'jo', chapter: 1 }, 'prev')).toEqual({ abbrev: 'mc', chapter: 16 });
    expect(adjacentReference('normal', { abbrev: 'lc', chapter: 1 }, 'prev')).toEqual({ abbrev: 'mc', chapter: 16 });
  });

  it('dentro do livro só muda o capítulo', () => {
    expect(adjacentReference('ideal', { abbrev: 'mc', chapter: 4 }, 'next')).toEqual({ abbrev: 'mc', chapter: 5 });
    expect(adjacentReference('ideal', { abbrev: 'mc', chapter: 4 }, 'prev')).toEqual({ abbrev: 'mc', chapter: 3 });
  });

  it('as pontas de cada modo não têm vizinho', () => {
    expect(adjacentReference('normal', { abbrev: 'gn', chapter: 1 }, 'prev')).toBeNull();
    expect(adjacentReference('normal', { abbrev: 'ap', chapter: 22 }, 'next')).toBeNull();
    expect(adjacentReference('ideal', { abbrev: 'mc', chapter: 1 }, 'prev')).toBeNull();
    expect(adjacentReference('ideal', { abbrev: 'ap', chapter: 22 }, 'next')).toBeNull();
    expect(adjacentReference('cronologica', { abbrev: 'gn', chapter: 1 }, 'prev')).toBeNull();
    expect(adjacentReference('cronologica', { abbrev: 'ap', chapter: 22 }, 'next')).toBeNull();
  });

  it('percorrer cada modo de ponta a ponta passa por todos os capítulos uma vez', () => {
    for (const mode of READING_MODE_IDS) {
      let ref: { abbrev: string; chapter: number } | null = startReference(mode);
      let count = 0;
      const books: string[] = [];
      while (ref) {
        count += 1;
        if (books[books.length - 1] !== ref.abbrev) books.push(ref.abbrev);
        ref = adjacentReference(mode, ref, 'next');
      }
      expect(count).toBe(TOTAL_CHAPTERS);
      expect(books).toEqual([...modeOrder(mode)]);
    }
  });

  it('Tito tem 3 capítulos e Filemom 1 na navegação, e capítulos inválidos não navegam', () => {
    expect(adjacentReference('normal', { abbrev: 'tt', chapter: 3 }, 'next')).toEqual({ abbrev: 'fm', chapter: 1 });
    expect(adjacentReference('normal', { abbrev: 'fm', chapter: 1 }, 'next')).toEqual({ abbrev: 'hb', chapter: 1 });
    expect(adjacentReference('normal', { abbrev: 'tt', chapter: 4 }, 'next')).toBeNull();
    expect(adjacentReference('normal', { abbrev: 'fm', chapter: 2 }, 'next')).toBeNull();
    expect(adjacentReference('ideal', { abbrev: 'xx', chapter: 1 }, 'next')).toBeNull();
    expect(adjacentReference('ideal', { abbrev: 'mc', chapter: 0 }, 'prev')).toBeNull();
  });

  it('Jó (job) e João (jo) são livros diferentes na navegação', () => {
    expect(adjacentReference('normal', { abbrev: 'job', chapter: 42 }, 'next')).toEqual({ abbrev: 'sl', chapter: 1 });
    expect(adjacentReference('normal', { abbrev: 'jo', chapter: 21 }, 'next')).toEqual({ abbrev: 'at', chapter: 1 });
    expect(adjacentReference('cronologica', { abbrev: 'job', chapter: 1 }, 'prev')).toEqual({ abbrev: 'gn', chapter: 50 });
  });

  it('avisos das pontas', () => {
    expect(edgeLabel('normal', 'start')).toBe('início da Bíblia');
    expect(edgeLabel('ideal', 'end')).toBe('fim do roteiro');
  });
});

describe('parâmetro de rota', () => {
  it('lê o modo e cai no Padrão quando ausente ou inválido', () => {
    expect(parseModeParam('ideal')).toBe('ideal');
    expect(parseModeParam(['cronologica', 'ideal'])).toBe('cronologica');
    expect(parseModeParam(undefined)).toBe('normal');
    expect(parseModeParam('qualquer')).toBe('normal');
    expect(isReadingMode('ideal')).toBe(true);
    expect(isReadingMode(3)).toBe(false);
  });
});

describe('progresso', () => {
  it('sem leitura: 0%', () => {
    const p = progressOfMode({}, 'ideal');
    expect(p).toMatchObject({ done: 0, total: TOTAL_CHAPTERS, percent: 0, booksDone: 0, booksTotal: 66 });
  });

  it('conta capítulos e livros completos; ignora capítulos que não existem', () => {
    const completed = { fm: [1, 2], tt: [1, 2, 3, 4], mc: [1, 2, 3] };
    const p = progressOfMode(completed, 'normal');
    expect(p.done).toBe(1 + 3 + 3);
    expect(p.booksDone).toBe(2);
  });

  it('só chega a 100% com tudo lido', () => {
    const all = Object.fromEntries(CANON.map((b) => [b.abbrev, Array.from({ length: b.chapters }, (_, i) => i + 1)]));
    expect(progressOfMode(all, 'cronologica').percent).toBe(100);
    const almost = { ...all, ap: all.ap.slice(1) };
    expect(progressOfMode(almost, 'cronologica').percent).toBe(99);
  });

  it('progresso por etapa', () => {
    const p = progressOfGroup({ mc: Array.from({ length: 16 }, (_, i) => i + 1) }, MODE_GROUPS.ideal[0]);
    expect(p.booksDone).toBe(1);
    expect(p.booksTotal).toBe(3);
  });

  it('próximo livro: o primeiro da ordem do modo ainda não terminado', () => {
    expect(nextBookOf('ideal', {})).toBe('mc');
    expect(nextBookOf('ideal', { mc: [1, 2] })).toBe('mc');
    expect(nextBookOf('ideal', { mc: Array.from({ length: 16 }, (_, i) => i + 1) })).toBe('jo');
    expect(nextBookOf('normal', {})).toBe('gn');
  });

  it('continuar leitura', () => {
    expect(resumeReference('ideal', null, {})).toBeNull();
    expect(resumeReference('ideal', { abbrev: 'mc', chapter: 4 }, {})).toEqual({ abbrev: 'mc', chapter: 4 });
    expect(resumeReference('ideal', { abbrev: 'mc', chapter: 4 }, { mc: [4] })).toEqual({ abbrev: 'mc', chapter: 5 });
    expect(resumeReference('ideal', { abbrev: 'mc', chapter: 16 }, { mc: [16] })).toEqual({ abbrev: 'jo', chapter: 1 });
    expect(resumeReference('ideal', { abbrev: 'xx', chapter: 1 }, {})).toBeNull();
  });

  it('rótulo da posição', () => {
    expect(positionLabel('ideal', { abbrev: 'mc', chapter: 4 })).toBe('Modo Ideal • Etapa 1 • Marcos 4');
    expect(positionLabel('normal', { abbrev: 'gn', chapter: 1 })).toBe('Modo Padrão • Gênesis 1');
    expect(positionLabel('cronologica', { abbrev: 'job', chapter: 3 })).toBe('Modo Cronológico • Época 1 • Jó 3');
    expect(startReference('ideal')).toEqual({ abbrev: 'mc', chapter: 1 });
    expect(startReference('normal')).toEqual({ abbrev: 'gn', chapter: 1 });
  });
});
