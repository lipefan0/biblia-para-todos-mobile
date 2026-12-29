/**
 * Modos de leitura: Padrão (ordem canônica), Cronológica (11 épocas) e Ideal (6 etapas).
 * Cada modo é uma lista ordenada dos mesmos 66 livros, inteiros, agrupados em épocas ou etapas.
 */
import { CANON_ORDER, bookNameOf, chaptersOfBook, isKnownBook } from './canon';
import type { Reference } from '../types/bible';

export type ReadingModeId = 'normal' | 'cronologica' | 'ideal';

export const READING_MODE_IDS: readonly ReadingModeId[] = ['normal', 'cronologica', 'ideal'];
export const DEFAULT_MODE: ReadingModeId = 'normal';

export type ModeGroup = {
  id: string;
  title: string;
  /** Uma frase que explica o grupo. */
  description: string;
  /** Abreviações, na ordem de leitura. */
  books: readonly string[];
};

export type ModeInfo = {
  id: ReadingModeId;
  /** Nome curto, usado no seletor. */
  label: string;
  /** Nome do modo em frases: "Modo Ideal". */
  fullLabel: string;
  /** Como o grupo se chama neste modo (vazio no Padrão). */
  groupNoun: string;
  /** O que o modo faz, em uma frase. */
  summary: string;
  /** Para quem serve (texto da ajuda). */
  help: string;
};

export const MODE_INFO: Readonly<Record<ReadingModeId, ModeInfo>> = {
  normal: {
    id: 'normal',
    label: 'Padrão',
    fullLabel: 'Modo Padrão',
    groupNoun: '',
    summary: 'A ordem tradicional da Bíblia, de Gênesis a Apocalipse.',
    help: 'Bom para consultar um livro específico ou ler do começo ao fim.',
  },
  cronologica: {
    id: 'cronologica',
    label: 'Cronológica',
    fullLabel: 'Modo Cronológico',
    groupNoun: 'Época',
    summary: 'Os livros inteiros na ordem aproximada em que os fatos aconteceram, em 11 épocas.',
    help: 'Bom para entender a história da Bíblia como uma linha do tempo.',
  },
  ideal: {
    id: 'ideal',
    label: 'Ideal',
    fullLabel: 'Modo Ideal',
    groupNoun: 'Etapa',
    summary: 'Um roteiro em 6 etapas para quem quer começar por Jesus e ir construindo a base da leitura.',
    help: 'Bom para quem está começando e não sabe por onde ir: deixa o Antigo Testamento mais longo para depois.',
  },
};

const NORMAL_GROUPS: readonly ModeGroup[] = [
  {
    id: 'vt',
    title: 'Antigo Testamento',
    description: 'A história de Israel, a lei, a poesia e os profetas.',
    books: CANON_ORDER.slice(0, 39),
  },
  {
    id: 'nt',
    title: 'Novo Testamento',
    description: 'A vida de Jesus, a Igreja primitiva e as cartas dos apóstolos.',
    books: CANON_ORDER.slice(39),
  },
];

const CRONOLOGICAL_GROUPS: readonly ModeGroup[] = [
  {
    id: 'origens',
    title: 'Origens e Patriarcas',
    description: 'Criação, dilúvio, patriarcas e a história de Jó no período patriarcal.',
    books: ['gn', 'job'],
  },
  {
    id: 'exodo',
    title: 'Êxodo e Lei',
    description: 'Libertação do Egito, aliança no Sinai e jornada no deserto.',
    books: ['ex', 'lv', 'nm', 'dt'],
  },
  {
    id: 'conquista',
    title: 'Conquista e Juízes',
    description: 'Entrada em Canaã, ciclo dos juízes e a história de Rute.',
    books: ['js', 'jz', 'rt'],
  },
  {
    id: 'reino-unido',
    title: 'Reino Unido',
    description: 'Saul, Davi e Salomão, acompanhados dos livros poéticos e de sabedoria da época.',
    books: ['1sm', '2sm', 'sl', '1cr', 'pv', 'ct', 'ec'],
  },
  {
    id: 'reino-dividido',
    title: 'Reino Dividido e Profetas',
    description: 'Divisão entre Israel e Judá e os profetas que atuaram antes do exílio.',
    books: ['1rs', '2rs', '2cr', 'ob', 'jl', 'jn', 'am', 'os', 'is', 'mq', 'na', 'sf', 'hc', 'jr'],
  },
  {
    id: 'exilio',
    title: 'Queda de Jerusalém e Exílio',
    description: 'Lamento pela destruição de Jerusalém e ministério profético na Babilônia.',
    books: ['lm', 'ez', 'dn'],
  },
  {
    id: 'retorno',
    title: 'Retorno e Reconstrução',
    description: 'Volta do exílio, reconstrução do templo e dos muros, e último profeta do AT.',
    books: ['ed', 'ag', 'zc', 'et', 'ne', 'ml'],
  },
  {
    id: 'jesus',
    title: 'Vida e Ministério de Jesus',
    description: 'Os quatro Evangelhos em ordem aproximada de composição e foco narrativo.',
    books: ['mc', 'mt', 'lc', 'jo'],
  },
  {
    id: 'igreja',
    title: 'Nascimento da Igreja',
    description: 'Pentecostes, primeiros discípulos e viagens missionárias.',
    books: ['at'],
  },
  {
    id: 'cartas',
    title: 'Cartas da Igreja Primitiva',
    description: 'Epístolas na ordem aproximada de escrita durante a expansão apostólica.',
    books: ['tg', 'gl', '1ts', '2ts', '1co', '2co', 'rm', 'ef', 'cl', 'fm', 'fp', '1tm', 'tt', '1pe', '2pe', '2tm'],
  },
  {
    id: 'finais',
    title: 'Cartas Finais e Apocalipse',
    description: 'Perseverança na fé, cartas joaninas e revelação final em Patmos.',
    books: ['hb', 'jd', '1jo', '2jo', '3jo', 'ap'],
  },
];

const IDEAL_GROUPS: readonly ModeGroup[] = [
  {
    id: 'conhecendo-jesus',
    title: 'Conhecendo Jesus',
    description:
      'Comece pelo centro da Bíblia: Marcos pela agilidade, João pela identidade de Cristo e Lucas como ponte direta para Atos.',
    books: ['mc', 'jo', 'lc'],
  },
  {
    id: 'igreja-e-fe',
    title: 'A Igreja e a Fé na Prática',
    description:
      'Veja a Igreja nascer em Atos, aplique a fé no dia a dia com cartas curtas e consolide os fundamentos em Romanos.',
    books: ['at', 'tg', 'fp', 'ef', 'cl', '1jo', 'rm'],
  },
  {
    id: 'oracao-e-sabedoria',
    title: 'Oração e Sabedoria Diária',
    description: 'Fortaleça o hábito diário com orações reais, sabedoria prática e reflexões sobre o sentido da vida.',
    books: ['sl', 'pv', 'ec', 'ct'],
  },
  {
    id: 'origens-e-israel',
    title: 'As Origens e a História de Israel',
    description:
      'Percorra a grande narrativa contínua da criação ao retorno do exílio já sabendo para onde a história aponta.',
    books: ['gn', 'ex', 'js', 'jz', 'rt', '1sm', '2sm', '1rs', '2rs', 'ed', 'ne', 'et'],
  },
  {
    id: 'cartas-complementares',
    title: 'Cartas Complementares do NT',
    description:
      'Conecte o Antigo Testamento recém-lido a Jesus por meio de Mateus e aprofunde o ensino apostólico nas demais cartas.',
    books: ['mt', 'gl', '1co', '2co', '1ts', '2ts', '1tm', '2tm', 'tt', 'fm', '1pe', '2pe', '2jo', '3jo', 'jd'],
  },
  {
    id: 'leis-profetas-apocalipse',
    title: 'Leis, Profetas e Apocalipse',
    description:
      'Com o panorama completo dominado, leia as leis, Jó, todos os Profetas, Hebreus (que ilumina Levítico) e feche com Apocalipse.',
    books: [
      'lv', 'nm', 'dt', '1cr', '2cr', 'job', 'is', 'jr', 'lm', 'ez', 'dn', 'os', 'jl', 'am', 'ob', 'jn', 'mq', 'na',
      'hc', 'sf', 'ag', 'zc', 'ml', 'hb', 'ap',
    ],
  },
];

export const MODE_GROUPS: Readonly<Record<ReadingModeId, readonly ModeGroup[]>> = {
  normal: NORMAL_GROUPS,
  cronologica: CRONOLOGICAL_GROUPS,
  ideal: IDEAL_GROUPS,
};

const ORDERS: Readonly<Record<ReadingModeId, readonly string[]>> = {
  normal: NORMAL_GROUPS.flatMap((group) => group.books),
  cronologica: CRONOLOGICAL_GROUPS.flatMap((group) => group.books),
  ideal: IDEAL_GROUPS.flatMap((group) => group.books),
};

/** Livros do modo, na ordem de leitura (sempre os mesmos 66, cada um uma vez). */
export function modeOrder(mode: ReadingModeId): readonly string[] {
  return ORDERS[mode];
}

export function isReadingMode(value: unknown): value is ReadingModeId {
  return value === 'normal' || value === 'cronologica' || value === 'ideal';
}

/** Lê o parâmetro `mode` da rota; ausente ou inválido vira o modo Padrão. */
export function parseModeParam(raw: string | string[] | undefined): ReadingModeId {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return isReadingMode(value) ? value : DEFAULT_MODE;
}

/** Índice do grupo (época/etapa) do livro dentro do modo, ou -1. */
export function groupIndexOf(mode: ReadingModeId, abbrev: string): number {
  return MODE_GROUPS[mode].findIndex((group) => group.books.includes(abbrev));
}

/** "Etapa 1", "Época 8"; vazio no modo Padrão. */
export function groupLabel(mode: ReadingModeId, abbrev: string): string {
  const noun = MODE_INFO[mode].groupNoun;
  const index = groupIndexOf(mode, abbrev);
  return noun && index >= 0 ? `${noun} ${index + 1}` : '';
}

/** Primeira leitura do modo: capítulo 1 do primeiro livro. */
export function startReference(mode: ReadingModeId): Reference {
  return { abbrev: ORDERS[mode][0], chapter: 1 };
}

function isValidReference(ref: Reference): boolean {
  return isKnownBook(ref.abbrev) && Number.isInteger(ref.chapter) && ref.chapter >= 1 && ref.chapter <= chaptersOfBook(ref.abbrev);
}

/**
 * Capítulo anterior ou seguinte na ordem do modo. Na ponta do livro passa ao livro vizinho
 * *do modo* (ex.: Marcos 16 vai para João 1 no Ideal e para Lucas 1 no Padrão).
 * `null` quando não há vizinho (início ou fim do modo) ou a referência é inválida.
 */
export function adjacentReference(
  mode: ReadingModeId,
  ref: Pick<Reference, 'abbrev' | 'chapter'>,
  direction: 'prev' | 'next',
): Reference | null {
  if (!isValidReference(ref)) return null;
  const order = ORDERS[mode];
  const index = order.indexOf(ref.abbrev);
  if (index < 0) return null;

  if (direction === 'next') {
    if (ref.chapter < chaptersOfBook(ref.abbrev)) return { abbrev: ref.abbrev, chapter: ref.chapter + 1 };
    const next = order[index + 1];
    return next === undefined ? null : { abbrev: next, chapter: 1 };
  }
  if (ref.chapter > 1) return { abbrev: ref.abbrev, chapter: ref.chapter - 1 };
  const prev = order[index - 1];
  return prev === undefined ? null : { abbrev: prev, chapter: chaptersOfBook(prev) };
}

/** Aviso do rodapé quando não há mais capítulos para um lado. */
export function edgeLabel(mode: ReadingModeId, edge: 'start' | 'end'): string {
  if (mode === 'normal') return edge === 'start' ? 'início da Bíblia' : 'fim da Bíblia';
  return edge === 'start' ? 'início do roteiro' : 'fim do roteiro';
}

/** "Modo Ideal • Etapa 1 • Marcos 4". Sem etapa/época no modo Padrão. */
export function positionLabel(
  mode: ReadingModeId,
  ref: Pick<Reference, 'abbrev' | 'chapter'>,
  books?: readonly { abbrev: string; name: string }[],
): string {
  const parts = [MODE_INFO[mode].fullLabel, groupLabel(mode, ref.abbrev), `${bookNameOf(ref.abbrev, books)} ${ref.chapter}`];
  return parts.filter(Boolean).join(' • ');
}

/** Capítulos lidos de cada livro (`abreviação -> números`). */
export type CompletedChapters = Readonly<Record<string, readonly number[]>>;

export type Progress = {
  done: number;
  total: number;
  /** 0 a 100. Só chega a 100 quando tudo foi lido. */
  percent: number;
  booksDone: number;
  booksTotal: number;
};

function readCount(completed: CompletedChapters, abbrev: string): number {
  const total = chaptersOfBook(abbrev);
  const seen = new Set<number>();
  for (const chapter of completed[abbrev] ?? []) {
    if (Number.isInteger(chapter) && chapter >= 1 && chapter <= total) seen.add(chapter);
  }
  return seen.size;
}

/** Capítulos lidos de um livro (ignora números fora do que o livro tem, como Tito 4). */
export function chaptersReadInBook(completed: CompletedChapters, abbrev: string): number {
  return readCount(completed, abbrev);
}

export function isBookComplete(completed: CompletedChapters, abbrev: string): boolean {
  const total = chaptersOfBook(abbrev);
  return total > 0 && readCount(completed, abbrev) === total;
}

/** Progresso de um conjunto de livros. */
export function progressOfBooks(completed: CompletedChapters, books: readonly string[]): Progress {
  let done = 0;
  let total = 0;
  let booksDone = 0;
  for (const abbrev of books) {
    done += readCount(completed, abbrev);
    total += chaptersOfBook(abbrev);
    if (isBookComplete(completed, abbrev)) booksDone += 1;
  }
  const percent = total === 0 ? 0 : done === total ? 100 : Math.floor((done / total) * 100);
  return { done, total, percent, booksDone, booksTotal: books.length };
}

export function progressOfGroup(completed: CompletedChapters, group: ModeGroup): Progress {
  return progressOfBooks(completed, group.books);
}

/** Progresso do modo inteiro, calculado só a partir dos capítulos lidos nele. */
export function progressOfMode(completed: CompletedChapters, mode: ReadingModeId): Progress {
  return progressOfBooks(completed, ORDERS[mode]);
}

/** Primeiro livro do modo que ainda não foi lido por inteiro (o "próximo livro"). */
export function nextBookOf(mode: ReadingModeId, completed: CompletedChapters): string | null {
  return ORDERS[mode].find((abbrev) => !isBookComplete(completed, abbrev)) ?? null;
}

export type LastPosition = { abbrev: string; chapter: number };

/**
 * Onde "Continuar leitura" abre: o último capítulo aberto no modo; se ele já foi marcado como lido,
 * o capítulo seguinte da ordem do modo. Sem histórico, `null` (a tela convida a começar do início).
 */
export function resumeReference(
  mode: ReadingModeId,
  last: LastPosition | null,
  completed: CompletedChapters,
): Reference | null {
  if (!last || !isValidReference(last)) return null;
  if (!(completed[last.abbrev] ?? []).includes(last.chapter)) return { abbrev: last.abbrev, chapter: last.chapter };
  return adjacentReference(mode, last, 'next') ?? { abbrev: last.abbrev, chapter: last.chapter };
}

/** Opções do seletor de modo (Padrão | Cronológica | Ideal). */
export const MODE_OPTIONS: readonly { value: ReadingModeId; label: string; accessibilityLabel: string }[] =
  READING_MODE_IDS.map((id) => ({
    value: id,
    label: MODE_INFO[id].label,
    accessibilityLabel: `${MODE_INFO[id].fullLabel}. ${MODE_INFO[id].summary}`,
  }));
