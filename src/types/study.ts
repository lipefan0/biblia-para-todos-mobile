/** Tipos do assistente de estudo (`/api/study/*` da API própria). */

/** Modos de 1 toque. A pergunta livre (`ask`) tem fluxo à parte. */
export type StudyMode = 'palavras' | 'contexto';

/** Passagem em estudo: o app envia só a referência; a API lê o texto do próprio banco. */
export type StudyRef = {
  version: string;
  abbrev: string;
  chapter: number;
  verse: number;
};

/** `GET /api/study/quota` (e o campo `quota` das respostas de estudo). */
export type StudyQuota = {
  plan: string;
  used: number;
  limit: number;
  remaining: number;
  /** Quando a cota volta (ISO 8601, meia-noite de Brasília). */
  resetsAt: string;
};

/** Resposta de `explain` e `ask`. */
export type StudyAnswer = {
  text: string;
  /** `true` quando a API serviu do cache dela (sem chamar a IA). */
  cached: boolean;
  quota: StudyQuota | null;
};

/** Dados do 429 `daily_limit_reached`. */
export type LimitInfo = {
  used: number;
  limit: number;
  resetsAt: string | null;
};
