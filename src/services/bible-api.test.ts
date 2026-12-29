import { describe, expect, it, vi } from 'vitest';

import { BibleApiError, DEFAULT_BIBLE_API_URL, apiBaseUrl, createBibleApi, resolveBaseUrl } from './bible-api';

const BASE = 'https://api.exemplo.test/api';

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const salmo23 = {
  book: { abbrev: { pt: 'sl', en: 'ps' }, name: 'Salmos', version: 'nvi' },
  chapter: { number: 23, verses: 2 },
  verses: [
    { number: 1, text: 'O SENHOR é o meu pastor; de nada terei falta.' },
    { number: 2, text: 'Em verdes pastagens me faz repousar.' },
  ],
};

const livros = [
  { abbrev: { pt: 'gn', en: 'gn' }, name: 'Gênesis', chapters: 50, testament: 'VT', comment: 'texto enorme' },
  { abbrev: { pt: 'jo', en: 'jo' }, name: 'João', chapters: 21, testament: 'NT' },
];

function api(fetchImpl: (url: string, init?: RequestInit) => Promise<Response>, timeoutMs = 10_000) {
  return createBibleApi({ baseUrl: BASE, fetchImpl, timeoutMs });
}

describe('URL da API própria', () => {
  it('o padrão é a API própria no Render (só o servidor, sem /api)', () => {
    expect(DEFAULT_BIBLE_API_URL).toBe('https://biblia-para-todos-api.onrender.com');
  });

  it('apiBaseUrl acrescenta /api e não duplica', () => {
    expect(apiBaseUrl('https://biblia-para-todos-api.onrender.com')).toBe('https://biblia-para-todos-api.onrender.com/api');
    expect(apiBaseUrl('https://biblia-para-todos-api.onrender.com/')).toBe('https://biblia-para-todos-api.onrender.com/api');
    expect(apiBaseUrl('https://minha.api/api')).toBe('https://minha.api/api');
  });

  it('as chamadas vão para <servidor>/api/... e nunca levam Authorization', async () => {
    const seen: { url: string; headers: Record<string, string> }[] = [];
    const fetchImpl = async (url: string, init?: RequestInit) => {
      seen.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
      return json(salmo23);
    };
    const bible = createBibleApi({ baseUrl: 'https://servidor.test', fetchImpl });
    await bible.getChapter('nvi', 'sl', 23);
    expect(seen[0].url).toBe('https://servidor.test/api/verses/nvi/sl/23');
    expect(Object.keys(seen[0].headers).map((h) => h.toLowerCase())).not.toContain('authorization');
  });
});

describe('resolveBaseUrl (fallback de URL)', () => {
  it('usa o endereço oficial quando a variável não existe ou está vazia', () => {
    expect(resolveBaseUrl(undefined)).toBe(DEFAULT_BIBLE_API_URL);
    expect(resolveBaseUrl(null)).toBe(DEFAULT_BIBLE_API_URL);
    expect(resolveBaseUrl('')).toBe(DEFAULT_BIBLE_API_URL);
    expect(resolveBaseUrl('   ')).toBe(DEFAULT_BIBLE_API_URL);
  });

  it('cai no padrão se não for uma URL http(s) válida', () => {
    expect(resolveBaseUrl('isso nao e url')).toBe(DEFAULT_BIBLE_API_URL);
    expect(resolveBaseUrl('ftp://servidor/api')).toBe(DEFAULT_BIBLE_API_URL);
  });

  it('aceita URL própria e tira a barra do fim', () => {
    expect(resolveBaseUrl(' https://minha.api/api/ ')).toBe('https://minha.api/api');
    expect(resolveBaseUrl('http://10.0.2.2:3000/api')).toBe('http://10.0.2.2:3000/api');
  });

  it('o cliente usa o padrão quando a URL é inválida', () => {
    expect(createBibleApi({ baseUrl: 'xx' }).baseUrl).toBe(DEFAULT_BIBLE_API_URL);
  });
});

describe('getChapter', () => {
  it('lê o capítulo, chama a rota certa e guarda em cache', async () => {
    const fetchImpl = vi.fn<FetchFn>(async () => json(salmo23));
    const bible = api(fetchImpl);

    const first = await bible.getChapter('nvi', 'sl', 23);
    const second = await bible.getChapter('nvi', 'sl', 23);

    expect(first).toEqual({
      version: 'nvi',
      book: { abbrev: 'sl', name: 'Salmos' },
      number: 23,
      verses: salmo23.verses,
    });
    expect(second).toBe(first);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0][0]).toBe(`${BASE}/verses/nvi/sl/23`);
  });

  it('a versão faz parte do cache: outra versão busca de novo', async () => {
    const fetchImpl = vi.fn<FetchFn>(async () => json(salmo23));
    const bible = api(fetchImpl);

    await bible.getChapter('nvi', 'sl', 23);
    await bible.getChapter('acf', 'sl', 23);

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[1][0]).toBe(`${BASE}/verses/acf/sl/23`);
  });

  it('duas leituras ao mesmo tempo viram uma só chamada', async () => {
    const fetchImpl = vi.fn<FetchFn>(async () => json(salmo23));
    const bible = api(fetchImpl);

    await Promise.all([bible.getChapter('nvi', 'sl', 23), bible.getChapter('nvi', 'sl', 23)]);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('erro HTTP vira BibleApiError com status e NÃO fica no cache', async () => {
    const fetchImpl = vi
      .fn<FetchFn>()
      .mockResolvedValueOnce(json({ error: 'x' }, 500))
      .mockResolvedValueOnce(json(salmo23));
    const bible = api(fetchImpl);

    const erro = await bible.getChapter('nvi', 'sl', 23).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(BibleApiError);
    expect(erro).toMatchObject({ kind: 'http', status: 500 });
    expect((erro as Error).message).toContain('HTTP 500');

    // tentar de novo funciona
    await expect(bible.getChapter('nvi', 'sl', 23)).resolves.toMatchObject({ number: 23 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('429 e 404 têm mensagem própria', async () => {
    const bible429 = api(async () => json({}, 429));
    await expect(bible429.getBooks()).rejects.toMatchObject({ kind: 'http', status: 429 });
    await expect(bible429.getBooks()).rejects.toThrow(/Muitas consultas/);

    const bible404 = api(async () => json({}, 404));
    await expect(bible404.getBook('xx')).rejects.toThrow(/não encontrou/);
  });

  it('falha de rede vira erro claro', async () => {
    const bible = api(async () => {
      throw new TypeError('Network request failed');
    });
    await expect(bible.getChapter('nvi', 'sl', 1)).rejects.toMatchObject({ kind: 'network' });
    await expect(bible.getChapter('nvi', 'sl', 1)).rejects.toThrow(/conexão com a internet/);
  });

  it('resposta fora do contrato vira erro de leitura, não quebra', async () => {
    await expect(api(async () => json({ nada: true })).getChapter('nvi', 'sl', 1)).rejects.toMatchObject({
      kind: 'parse',
    });
    await expect(
      api(async () => new Response('<html>oops</html>', { status: 200 })).getChapter('nvi', 'sl', 1),
    ).rejects.toMatchObject({ kind: 'parse' });
  });
});

describe('timeout', () => {
  it('aborta e avisa quando a API passa do tempo', async () => {
    const fetchImpl = (_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    const bible = api(fetchImpl, 20);

    const erro = await bible.getVersions().catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(BibleApiError);
    expect(erro).toMatchObject({ kind: 'timeout' });
  });

  it('o padrão é 30 segundos', async () => {
    vi.useFakeTimers();
    try {
      let abortou = false;
      const fetchImpl = (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            abortou = true;
            reject(new DOMException('aborted', 'AbortError'));
          });
        });
      const bible = createBibleApi({ baseUrl: BASE, fetchImpl });
      const pendente = bible.getVersions().catch((e: unknown) => e);

      await vi.advanceTimersByTimeAsync(29_999);
      expect(abortou).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(abortou).toBe(true);
      expect(await pendente).toMatchObject({ kind: 'timeout' });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('versões e livros', () => {
  it('getVersions lê a lista e usa cache', async () => {
    const fetchImpl = vi.fn<FetchFn>(async () => json([{ version: 'nvi', verses: 31105 }, { version: 'kjv', verses: 31101 }, { x: 1 }]));
    const bible = api(fetchImpl);

    const versions = await bible.getVersions();
    await bible.getVersions();

    expect(versions).toEqual([
      { version: 'nvi', verses: 31105 },
      { version: 'kjv', verses: 31101 },
    ]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0][0]).toBe(`${BASE}/versions`);
  });

  it('getBooks guarda só o que o app usa', async () => {
    const fetchImpl = vi.fn<FetchFn>(async () => json(livros));
    const bible = api(fetchImpl);

    const books = await bible.getBooks();
    await bible.getBooks();

    expect(books).toEqual([
      { abbrev: 'gn', name: 'Gênesis', testament: 'VT', chapters: 50 },
      { abbrev: 'jo', name: 'João', testament: 'NT', chapters: 21 },
    ]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('getBook usa /books/:abbrev', async () => {
    const fetchImpl = vi.fn<FetchFn>(async () => json(livros[1]));
    const book = await api(fetchImpl).getBook('jo');

    expect(book).toMatchObject({ abbrev: 'jo', chapters: 21, testament: 'NT' });
    expect(fetchImpl.mock.calls[0][0]).toBe(`${BASE}/books/jo`);
  });

  it('lista vazia de versões ou de livros é resposta inesperada', async () => {
    await expect(api(async () => json([])).getVersions()).rejects.toMatchObject({ kind: 'parse' });
    await expect(api(async () => json([])).getBooks()).rejects.toMatchObject({ kind: 'parse' });
  });

  it('check devolve true quando a API diz ok', async () => {
    const fetchImpl = vi.fn<FetchFn>(async () => json({ status: 'ok', result: 'success' }));
    await expect(api(fetchImpl).check()).resolves.toBe(true);
    expect(fetchImpl.mock.calls[0][0]).toBe(`${BASE}/check`);
  });
});

describe('versículo aleatório e busca', () => {
  it('getRandomVerse lê o versículo e não usa cache', async () => {
    const fetchImpl = vi.fn<FetchFn>(async () =>
      json({ book: { abbrev: { pt: 'gn' }, name: 'Gênesis' }, chapter: 40, number: 5, text: 'o copeiro...' }),
    );
    const bible = api(fetchImpl);

    const verse = await bible.getRandomVerse('nvi');
    await bible.getRandomVerse('nvi');

    expect(verse).toEqual({
      version: 'nvi',
      book: { abbrev: 'gn', name: 'Gênesis' },
      chapter: 40,
      number: 5,
      text: 'o copeiro...',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[0][0]).toBe(`${BASE}/verses/nvi/random`);
  });

  it('searchVerses faz POST com versão e termo e lê as ocorrências', async () => {
    const fetchImpl = vi.fn<FetchFn>(async () =>
      json({
        occurrence: 499,
        version: 'nvi',
        verses: [
          { book: { abbrev: { pt: 'jo' }, name: 'João', comment: 'enorme' }, chapter: 3, number: 16, text: 'Porque Deus tanto amou o mundo...' },
          { oops: true },
        ],
      }),
    );
    const result = await api(fetchImpl).searchVerses('nvi', 'amor');

    expect(result).toEqual({
      version: 'nvi',
      occurrence: 499,
      verses: [
        { book: { abbrev: 'jo', name: 'João' }, chapter: 3, number: 16, text: 'Porque Deus tanto amou o mundo...' },
      ],
    });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(`${BASE}/verses/search`);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ version: 'nvi', search: 'amor' });
    expect((init?.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('busca sem resultado volta com lista vazia', async () => {
    const result = await api(async () => json({ occurrence: 0, verses: [] })).searchVerses('nvi', 'zzzz');
    expect(result).toMatchObject({ occurrence: 0, verses: [] });
  });

  it('busca com erro HTTP não é cacheada', async () => {
    const fetchImpl = vi
      .fn<FetchFn>()
      .mockResolvedValueOnce(json({}, 503))
      .mockResolvedValueOnce(json({ occurrence: 1, verses: [] }));
    const bible = api(fetchImpl);

    await expect(bible.searchVerses('nvi', 'amor')).rejects.toMatchObject({ status: 503 });
    await expect(bible.searchVerses('nvi', 'amor')).resolves.toMatchObject({ occurrence: 1 });
  });
});

describe('clearCache', () => {
  it('esquece o que foi lido', async () => {
    const fetchImpl = vi.fn<FetchFn>(async () => json(livros));
    const bible = api(fetchImpl);

    await bible.getBooks();
    bible.clearCache();
    await bible.getBooks();

    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe('parseBook (correção de Tito e Filemom)', () => {
  it('corrige a contagem de capítulos que a API informa errada', async () => {
    const { parseBook } = await import('./bible-api');
    expect(parseBook({ abbrev: { pt: 'tt', en: 'tt' }, name: 'Tito', chapters: 2, testament: 'NT' }).chapters).toBe(3);
    expect(parseBook({ abbrev: { pt: 'fm', en: 'phm' }, name: 'Filemom', chapters: 4, testament: 'NT' }).chapters).toBe(1);
    expect(parseBook({ abbrev: { pt: 'gn', en: 'gn' }, name: 'Gênesis', chapters: 50, testament: 'VT' }).chapters).toBe(50);
  });
});
