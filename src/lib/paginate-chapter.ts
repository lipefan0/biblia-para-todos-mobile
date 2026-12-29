/**
 * Motor de paginação de capítulo (puro e determinístico, sem React nem módulos nativos).
 *
 * Divide os versículos de um capítulo em páginas que cabem na área útil, sem scroll vertical:
 * - versículos inteiros ficam juntos quando cabem em uma página;
 * - um versículo maior que a página é quebrado em linhas (portanto entre palavras) em páginas
 *   consecutivas, sem cortar nem repetir texto;
 * - o "quebrador de linhas" é injetado: no app vem da medição real do texto (`onTextLayout`);
 *   nos testes e como reserva, usa-se `createEstimatedLineBreaker`.
 */

export type VerseInput = { number: number; text: string };

/** Trecho de um versículo dentro de uma página (o versículo inteiro ou só uma parte dele). */
export type PageSegment = {
  verse: number;
  text: string;
  /** `true` se este trecho começa o versículo (mostra o número). */
  startsVerse: boolean;
  /** `true` se este trecho termina o versículo. */
  endsVerse: boolean;
};

export type Page = {
  index: number;
  segments: PageSegment[];
  firstVerse: number;
  lastVerse: number;
};

/** Devolve as linhas que o versículo ocupa na largura útil (a 1ª linha já considera o número). */
export type LineBreaker = (verse: VerseInput) => string[];

export type PaginateOptions = {
  /** Altura útil de uma página, em px (já descontados rodapé, cabeçalho e margens). */
  height: number;
  lineHeight: number;
  /** Espaço vertical entre dois trechos na mesma página, em px. */
  verseGap: number;
  breakLines: LineBreaker;
};

/** Junta linhas medidas sem perder palavras (cada linha perde só o espaço do fim). */
export function joinLines(lines: readonly string[]): string {
  return lines
    .map((line) => line.replace(/\s+$/, ''))
    .filter((line) => line.length > 0)
    .join(' ');
}

/** Quantas linhas cabem em `height` (sempre pelo menos 1, para nunca travar a paginação). */
export function linesThatFit(height: number, lineHeight: number): number {
  if (!(lineHeight > 0)) return 1;
  return Math.max(1, Math.floor(height / lineHeight));
}

export function paginateChapter(verses: readonly VerseInput[], options: PaginateOptions): Page[] {
  const { height, lineHeight, verseGap, breakLines } = options;
  const pages: Page[] = [];
  let segments: PageSegment[] = [];
  let used = 0;

  const flush = () => {
    if (segments.length === 0) return;
    pages.push({
      index: pages.length,
      segments,
      firstVerse: segments[0].verse,
      lastVerse: segments[segments.length - 1].verse,
    });
    segments = [];
    used = 0;
  };

  /** Linhas que ainda cabem na página atual para um novo trecho. */
  const remainingLines = () => {
    const free = segments.length === 0 ? height : height - used - verseGap;
    return Math.floor(free / lineHeight);
  };

  const place = (verse: number, lines: string[], startsVerse: boolean, endsVerse: boolean) => {
    const gap = segments.length === 0 ? 0 : verseGap;
    segments.push({ verse, text: joinLines(lines), startsVerse, endsVerse });
    used += gap + lines.length * lineHeight;
  };

  for (const verse of verses) {
    let lines = breakLines(verse);
    if (lines.length === 0) lines = [verse.text];

    const pageCapacity = linesThatFit(height, lineHeight);

    // Cabe inteiro na página atual.
    if (lines.length <= remainingLines()) {
      place(verse.number, lines, true, true);
      continue;
    }

    // Cabe inteiro em uma página nova: não parte o versículo.
    if (lines.length <= pageCapacity) {
      flush();
      place(verse.number, lines, true, true);
      continue;
    }

    // Maior que uma página: preenche o que sobra e continua nas páginas seguintes.
    let rest = lines;
    let first = true;
    while (rest.length > 0) {
      let room = remainingLines();
      if (room < 1) {
        flush();
        room = pageCapacity;
      }
      const take = Math.min(room, rest.length);
      place(verse.number, rest.slice(0, take), first, take === rest.length);
      rest = rest.slice(take);
      first = false;
      if (rest.length > 0) flush();
    }
  }

  flush();
  return pages;
}

/** Índice da página que mostra o versículo (o começo dele); se não existir, o próximo versículo, ou a última página. */
export function pageIndexForVerse(pages: readonly Page[], verse: number | undefined): number {
  if (pages.length === 0) return 0;
  if (verse === undefined) return 0;
  const starting = pages.findIndex((p) => p.segments.some((s) => s.verse === verse && s.startsVerse));
  if (starting >= 0) return starting;
  const containing = pages.findIndex((p) => p.segments.some((s) => s.verse === verse));
  if (containing >= 0) return containing;
  const following = pages.findIndex((p) => p.lastVerse > verse);
  return following >= 0 ? following : pages.length - 1;
}

/** Versículo de referência da página (o primeiro que ela mostra), para manter a posição ao recalcular. */
export function currentVerseOfPage(pages: readonly Page[], pageIndex: number): number | undefined {
  const page = pages[Math.min(Math.max(pageIndex, 0), pages.length - 1)];
  return page?.firstVerse;
}

/** Faixa de versículos da página, ex.: `v. 1–7` ou `v. 3`. */
export function pageRangeLabel(page: Pick<Page, 'firstVerse' | 'lastVerse'>): string {
  return page.firstVerse === page.lastVerse ? `v. ${page.firstVerse}` : `v. ${page.firstVerse}–${page.lastVerse}`;
}

export function pageProgressLabel(index: number, total: number): string {
  return `Página ${index + 1} de ${total}`;
}

// ---------------------------------------------------------------------------
// Estimativa de linhas (determinística): usada nos testes e como reserva quando a medição real
// não está disponível. Prefere sobrestimar para nunca cortar texto.
// ---------------------------------------------------------------------------

const NARROW = new Set("iljtfI.,;:!'’‘ ()|".split(''));
const WIDE = new Set('mwMW@%'.split(''));

/** Largura aproximada de um caractere, em múltiplos do tamanho da fonte. */
export function charWidthEm(char: string): number {
  if (char === ' ') return 0.28;
  if (NARROW.has(char)) return 0.3;
  if (WIDE.has(char)) return 0.85;
  if (char >= 'A' && char <= 'Z') return 0.66;
  if (char >= '0' && char <= '9') return 0.56;
  return 0.54;
}

function textWidthEm(text: string): number {
  let total = 0;
  for (const char of text) total += charWidthEm(char);
  return total;
}

/** Quebra um texto em linhas por palavras (palavra maior que a linha é partida em pedaços). */
export function wrapWords(text: string, maxWidthEm: number): string[] {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const lines: string[] = [];
  let current = '';
  let currentWidth = 0;
  const space = charWidthEm(' ');

  const pushCurrent = () => {
    if (current.length > 0) lines.push(current);
    current = '';
    currentWidth = 0;
  };

  for (const word of words) {
    let piece = word;
    let pieceWidth = textWidthEm(piece);

    while (pieceWidth > maxWidthEm) {
      // Palavra maior que a linha inteira: parte em pedaços que cabem.
      pushCurrent();
      let chunk = '';
      let chunkWidth = 0;
      let consumed = 0;
      for (const char of piece) {
        const w = charWidthEm(char);
        if (chunk.length > 0 && chunkWidth + w > maxWidthEm) break;
        chunk += char;
        chunkWidth += w;
        consumed += char.length;
      }
      lines.push(chunk);
      piece = piece.slice(consumed);
      pieceWidth = textWidthEm(piece);
    }
    if (piece.length === 0) continue;

    if (current.length === 0) {
      current = piece;
      currentWidth = pieceWidth;
    } else if (currentWidth + space + pieceWidth <= maxWidthEm) {
      current += ` ${piece}`;
      currentWidth += space + pieceWidth;
    } else {
      pushCurrent();
      current = piece;
      currentWidth = pieceWidth;
    }
  }
  pushCurrent();
  return lines;
}

/** Quebrador de linhas por estimativa: `width` e `fontSize` em px; o número do versículo entra na 1ª linha. */
export function createEstimatedLineBreaker({
  width,
  fontSize,
  safety = 1.05,
}: {
  width: number;
  fontSize: number;
  /** Fator que sobrestima a largura do texto (evita subestimar linhas). */
  safety?: number;
}): LineBreaker {
  const maxWidthEm = Math.max(width, fontSize) / fontSize / safety;
  return (verse) => {
    const text = verse.text.trim();
    const prefix = `${verse.number} `;
    const lines = wrapWords(`${prefix}${text}`, maxWidthEm);
    // Tira o número da primeira linha: o app o desenha com estilo próprio.
    return stripVersePrefix(verse.number, lines);
  };
}

/**
 * Normaliza as linhas medidas no app: a 1ª linha vem com o número do versículo, que é removido.
 * Mantém todas as palavras do texto.
 */
export function stripVersePrefix(verseNumber: number, lines: readonly string[]): string[] {
  if (lines.length === 0) return [];
  const [first, ...others] = lines;
  const cleaned = first.replace(new RegExp(`^\\s*${verseNumber}\\s*`), '');
  return [cleaned, ...others];
}
