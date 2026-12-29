/**
 * Tipos alinhados aos contratos da API pública A Bíblia Digital
 * (https://abibliadigital.api.br/api). Só os campos que o app usa; o resto da resposta é ignorado.
 */

export type Testament = 'VT' | 'NT';

/** `GET /versions` -> `[{ version, verses }]`. */
export type BibleVersion = {
  /** Código da versão, ex.: `nvi`. */
  version: string;
  /** Quantidade de versículos disponíveis nessa versão. */
  verses: number;
};

/** `GET /books` e `GET /books/:abbrev`. */
export type Book = {
  /** Abreviação em português, ex.: `sl`, `jo`. É a que vai nas rotas. */
  abbrev: string;
  name: string;
  testament: Testament;
  /** Quantidade de capítulos. */
  chapters: number;
};

export type Verse = {
  number: number;
  text: string;
};

/** `GET /verses/:version/:abbrev/:chapter`. */
export type Chapter = {
  version: string;
  book: { abbrev: string; name: string };
  number: number;
  verses: Verse[];
};

/** `GET /verses/:version/random`. */
export type RandomVerse = {
  version: string;
  book: { abbrev: string; name: string };
  chapter: number;
  number: number;
  text: string;
};

export type SearchHit = {
  book: { abbrev: string; name: string };
  chapter: number;
  number: number;
  text: string;
};

/** `POST /verses/search` com `{ version, search }`. */
export type SearchResult = {
  version: string;
  /** Total de ocorrências informado pela API. */
  occurrence: number;
  verses: SearchHit[];
};

/** Referência de um versículo ou capítulo, para navegar até ele. */
export type Reference = {
  abbrev: string;
  chapter: number;
  verse?: number;
};
