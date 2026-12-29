import { describe, expect, it } from 'vitest';

import {
  buildPagerItems,
  itemIndexForPage,
  itemIndexFromOffset,
  resolveSettle,
  stepTarget,
} from './pager';
import {
  createEstimatedLineBreaker,
  currentVerseOfPage,
  joinLines,
  linesThatFit,
  pageIndexForVerse,
  pageProgressLabel,
  pageRangeLabel,
  paginateChapter,
  stripVersePrefix,
  wrapWords,
  type Page,
  type VerseInput,
} from './paginate-chapter';
import { isLastPageParam, readHref } from './routes';

/** Versículo sintético e reproduzível: `n` palavras do tipo `v12w3`. */
function makeVerse(number: number, wordCount: number): VerseInput {
  return { number, text: Array.from({ length: wordCount }, (_, i) => `v${number}w${i + 1}`).join(' ') };
}

function makeChapter(count: number, wordsPerVerse = 12): VerseInput[] {
  return Array.from({ length: count }, (_, i) => makeVerse(i + 1, wordsPerVerse));
}

const SCREEN = { width: 320, height: 560 };

function paginateAt(verses: VerseInput[], fontSize: number, size = SCREEN): Page[] {
  const lineHeight = Math.round(fontSize * 1.55);
  return paginateChapter(verses, {
    height: size.height,
    lineHeight,
    verseGap: 8,
    breakLines: createEstimatedLineBreaker({ width: size.width, fontSize }),
  });
}

/** Todas as palavras do texto das páginas, na ordem. */
function wordsOfPages(pages: Page[]): string[] {
  return pages.flatMap((p) => p.segments.flatMap((s) => s.text.split(/\s+/).filter(Boolean)));
}

function wordsOfVerses(verses: VerseInput[]): string[] {
  return verses.flatMap((v) => v.text.split(/\s+/).filter(Boolean));
}

/** Altura que a página ocupa (linhas + espaços), para conferir que cabe. */
function pageHeight(page: Page, fontSize: number, width: number): number {
  const lineHeight = Math.round(fontSize * 1.55);
  const breaker = createEstimatedLineBreaker({ width, fontSize });
  const lines = page.segments.reduce((total, segment) => {
    const full = breaker({ number: segment.verse, text: segment.text });
    return total + (segment.startsVerse ? full.length : wrapWords(segment.text, width / fontSize / 1.05).length);
  }, 0);
  return lines * lineHeight + (page.segments.length - 1) * 8;
}

describe('paginateChapter', () => {
  it('capítulo curto cabe em 1 página', () => {
    const verses = makeChapter(3, 8);
    const pages = paginateAt(verses, 18);
    expect(pages).toHaveLength(1);
    expect(pages[0].firstVerse).toBe(1);
    expect(pages[0].lastVerse).toBe(3);
    expect(pages[0].segments.every((s) => s.startsVerse && s.endsVerse)).toBe(true);
  });

  it('capítulo longo vira várias páginas sem perder nem duplicar texto', () => {
    const verses = makeChapter(60, 14);
    const pages = paginateAt(verses, 18);
    expect(pages.length).toBeGreaterThan(3);
    expect(wordsOfPages(pages)).toEqual(wordsOfVerses(verses));
    // páginas numeradas em sequência, versículos em ordem crescente
    pages.forEach((p, i) => expect(p.index).toBe(i));
    const order = pages.flatMap((p) => p.segments.map((s) => s.verse));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('nenhuma página passa da altura útil', () => {
    const verses = makeChapter(40, 25);
    const fontSize = 20;
    const pages = paginateAt(verses, fontSize);
    for (const page of pages) {
      expect(pageHeight(page, fontSize, SCREEN.width)).toBeLessThanOrEqual(SCREEN.height);
    }
  });

  it('mantém versículos inteiros quando cabem (só o maior que a página é dividido)', () => {
    const verses = [...makeChapter(30, 12), makeVerse(31, 400), ...makeChapter(5, 6).map((v) => ({ ...v, number: v.number + 31 }))];
    const pages = paginateAt(verses, 18);
    const parts = new Map<number, number>();
    for (const page of pages) for (const s of page.segments) parts.set(s.verse, (parts.get(s.verse) ?? 0) + 1);
    for (const [verse, count] of parts) {
      if (verse !== 31) expect(count).toBe(1);
    }
    expect(parts.get(31)).toBeGreaterThan(1);
  });

  it('versículo maior que a página é dividido por palavras sem perder texto', () => {
    const big = makeVerse(5, 600);
    const verses = [makeVerse(1, 10), makeVerse(2, 10), big, makeVerse(6, 10)];
    const pages = paginateAt(verses, 18);
    const bigSegments = pages.flatMap((p) => p.segments.filter((s) => s.verse === 5));

    expect(bigSegments.length).toBeGreaterThan(1);
    expect(bigSegments[0].startsVerse).toBe(true);
    expect(bigSegments[0].endsVerse).toBe(false);
    expect(bigSegments.slice(1).every((s) => !s.startsVerse)).toBe(true);
    expect(bigSegments[bigSegments.length - 1].endsVerse).toBe(true);
    // as palavras do versículo 5 reaparecem inteiras, na ordem
    expect(bigSegments.flatMap((s) => s.text.split(/\s+/))).toEqual(big.text.split(/\s+/));
    // e o capítulo todo continua completo
    expect(wordsOfPages(pages)).toEqual(wordsOfVerses(verses));
    // os trechos ficam em páginas consecutivas
    const pageIdx = pages.flatMap((p) => p.segments.filter((s) => s.verse === 5).map(() => p.index));
    for (let i = 1; i < pageIdx.length; i++) expect(pageIdx[i] - pageIdx[i - 1]).toBeLessThanOrEqual(1);
  });

  it('é determinístico: mesma entrada, mesmas páginas', () => {
    const verses = makeChapter(45, 17);
    expect(paginateAt(verses, 21)).toEqual(paginateAt(verses, 21));
  });

  it('palavra maior que a linha é partida sem perder caracteres', () => {
    const verses = [{ number: 1, text: 'x'.repeat(200) }];
    const pages = paginateAt(verses, 18, { width: 200, height: 400 });
    expect(wordsOfPages(pages).join('')).toBe('x'.repeat(200));
  });

  it('altura menor que uma linha não trava (1 linha por página)', () => {
    const verses = makeChapter(3, 5);
    const pages = paginateChapter(verses, {
      height: 5,
      lineHeight: 28,
      verseGap: 8,
      breakLines: createEstimatedLineBreaker({ width: 320, fontSize: 18 }),
    });
    expect(pages.length).toBeGreaterThanOrEqual(3);
    expect(wordsOfPages(pages)).toEqual(wordsOfVerses(verses));
  });

  it('capítulo vazio não gera páginas', () => {
    expect(paginateAt([], 18)).toEqual([]);
  });
});

describe('recálculo e posição de leitura', () => {
  it('ao aumentar a fonte, o versículo que o usuário lia continua na página mostrada', () => {
    const verses = makeChapter(50, 14);
    const small = paginateAt(verses, 16);
    const large = paginateAt(verses, 26);
    expect(large.length).toBeGreaterThan(small.length);

    const readingPage = Math.floor(small.length / 2);
    const verse = currentVerseOfPage(small, readingPage)!;
    const newPage = pageIndexForVerse(large, verse);

    expect(large[newPage].segments.some((s) => s.verse === verse)).toBe(true);
    // diminuindo de novo, o mesmo versículo segue na página escolhida
    const back = paginateAt(verses, 16);
    expect(back[pageIndexForVerse(back, verse)].segments.some((s) => s.verse === verse)).toBe(true);
  });

  it('largura diferente (rotação) recalcula e preserva o versículo', () => {
    const verses = makeChapter(50, 14);
    const portrait = paginateAt(verses, 18, { width: 360, height: 640 });
    const landscape = paginateAt(verses, 18, { width: 700, height: 300 });
    const verse = currentVerseOfPage(portrait, 2)!;
    const page = landscape[pageIndexForVerse(landscape, verse)];
    expect(page.segments.some((s) => s.verse === verse)).toBe(true);
    expect(wordsOfPages(landscape)).toEqual(wordsOfVerses(verses));
  });

  it('targetVerse abre na página certa', () => {
    const verses = makeChapter(80, 14);
    const pages = paginateAt(verses, 18);
    for (const target of [1, 16, 40, 80]) {
      const page = pages[pageIndexForVerse(pages, target)];
      expect(page.segments.some((s) => s.verse === target && s.startsVerse)).toBe(true);
    }
  });

  it('targetVerse de um versículo dividido abre na página onde ele começa', () => {
    const verses = [makeVerse(1, 10), makeVerse(2, 700), makeVerse(3, 10)];
    const pages = paginateAt(verses, 18);
    const index = pageIndexForVerse(pages, 2);
    expect(pages[index].segments.find((s) => s.verse === 2)?.startsVerse).toBe(true);
  });

  it('versículo inexistente cai no próximo ou na última página; sem versículo, na primeira', () => {
    const verses = [makeVerse(1, 10), makeVerse(3, 10), makeVerse(10, 10)];
    const pages = paginateAt(verses, 18);
    expect(pageIndexForVerse(pages, 2)).toBe(0);
    expect(pageIndexForVerse(pages, 999)).toBe(pages.length - 1);
    expect(pageIndexForVerse(pages, undefined)).toBe(0);
    expect(pageIndexForVerse([], 5)).toBe(0);
  });

  it('currentVerseOfPage respeita os limites', () => {
    const pages = paginateAt(makeChapter(40, 14), 18);
    expect(currentVerseOfPage(pages, -3)).toBe(pages[0].firstVerse);
    expect(currentVerseOfPage(pages, 999)).toBe(pages[pages.length - 1].firstVerse);
    expect(currentVerseOfPage([], 0)).toBeUndefined();
  });
});

describe('limites de página e de capítulo (carrossel)', () => {
  it('sentinelas só existem quando há capítulo anterior/seguinte', () => {
    expect(buildPagerItems(3, false, false).map((i) => i.kind)).toEqual(['page', 'page', 'page']);
    expect(buildPagerItems(2, true, true).map((i) => i.kind)).toEqual(['prev', 'page', 'page', 'next']);
    expect(buildPagerItems(2, true, false).map((i) => i.kind)).toEqual(['prev', 'page', 'page']);
    expect(buildPagerItems(2, false, true).map((i) => i.kind)).toEqual(['page', 'page', 'next']);
  });

  it('parar na sentinela troca de capítulo; parar numa página só atualiza a posição', () => {
    const items = buildPagerItems(2, true, true);
    expect(resolveSettle(items, 0)).toEqual({ type: 'prev' });
    expect(resolveSettle(items, 1)).toEqual({ type: 'page', pageIndex: 0 });
    expect(resolveSettle(items, 2)).toEqual({ type: 'page', pageIndex: 1 });
    expect(resolveSettle(items, 3)).toEqual({ type: 'next' });
    expect(resolveSettle(items, 9)).toBeNull();
  });

  it('índice do carrossel conta a sentinela inicial', () => {
    expect(itemIndexForPage(0, true)).toBe(1);
    expect(itemIndexForPage(0, false)).toBe(0);
    expect(itemIndexForPage(4, true)).toBe(5);
  });

  it('deslocamento vira índice dentro dos limites', () => {
    expect(itemIndexFromOffset(0, 360, 4)).toBe(0);
    expect(itemIndexFromOffset(361, 360, 4)).toBe(1);
    expect(itemIndexFromOffset(5000, 360, 4)).toBe(3);
    expect(itemIndexFromOffset(-40, 360, 4)).toBe(0);
    expect(itemIndexFromOffset(100, 0, 4)).toBe(0);
  });

  it('virar página respeita as pontas', () => {
    expect(stepTarget(4, 0, -1)).toBeNull();
    expect(stepTarget(4, 3, 1)).toBeNull();
    expect(stepTarget(4, 1, 1)).toBe(2);
    expect(stepTarget(4, 2, -1)).toBe(1);
  });

  it('rota: última página e versículo viram parâmetros', () => {
    expect(readHref({ abbrev: 'jo', chapter: 3 })).toEqual({
      pathname: '/read/[abbrev]/[chapter]',
      params: { abbrev: 'jo', chapter: '3' },
    });
    expect(readHref({ abbrev: 'jo', chapter: 3, verse: 16 })).toEqual({
      pathname: '/read/[abbrev]/[chapter]',
      params: { abbrev: 'jo', chapter: '3', verse: '16' },
    });
    expect(readHref({ abbrev: 'jo', chapter: 2 }, { lastPage: true })).toEqual({
      pathname: '/read/[abbrev]/[chapter]',
      params: { abbrev: 'jo', chapter: '2', pagina: 'ultima' },
    });
    expect(isLastPageParam('ultima')).toBe(true);
    expect(isLastPageParam(['ultima'])).toBe(true);
    expect(isLastPageParam('x')).toBe(false);
    expect(isLastPageParam(undefined)).toBe(false);
  });
});

describe('utilitários', () => {
  it('rótulos de página e faixa de versículos', () => {
    expect(pageProgressLabel(0, 12)).toBe('Página 1 de 12');
    expect(pageRangeLabel({ firstVerse: 1, lastVerse: 7 })).toBe('v. 1–7');
    expect(pageRangeLabel({ firstVerse: 3, lastVerse: 3 })).toBe('v. 3');
  });

  it('stripVersePrefix remove só o número do começo, sem perder palavras', () => {
    expect(stripVersePrefix(16, ['16 Porque Deus ', 'tanto amou'])).toEqual(['Porque Deus ', 'tanto amou']);
    expect(stripVersePrefix(1, ['1 1 reis'])).toEqual(['1 reis']);
    expect(stripVersePrefix(5, [])).toEqual([]);
  });

  it('joinLines ignora espaços do fim e linhas vazias', () => {
    expect(joinLines(['a b ', '', 'c\n'])).toBe('a b c');
  });

  it('linesThatFit nunca devolve menos de 1', () => {
    expect(linesThatFit(100, 25)).toBe(4);
    expect(linesThatFit(3, 25)).toBe(1);
    expect(linesThatFit(100, 0)).toBe(1);
  });

  it('wrapWords respeita a largura e mantém as palavras', () => {
    const lines = wrapWords('um dois três quatro cinco seis sete oito', 8);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe('um dois três quatro cinco seis sete oito');
  });
});
