import type { BibleVersion } from '../types/bible';

export const DEFAULT_VERSION = 'nvi';

/** Versões em português em destaque, na ordem em que aparecem. */
export const PT_VERSIONS: readonly { code: string; label: string }[] = [
  { code: 'nvi', label: 'Nova Versão Internacional' },
  { code: 'nvt', label: 'Nova Versão Transformadora' },
  { code: 'ntlh', label: 'Nova Tradução na Linguagem de Hoje' },
  { code: 'acf', label: 'Almeida Corrigida Fiel' },
  { code: 'aa', label: 'Almeida (AA)' },
  { code: 'as21', label: 'Almeida Século 21' },
  { code: 'blivre', label: 'Bíblia Livre' },
  { code: 'ol', label: 'O Livro' },
  { code: 'mens', label: 'A Mensagem' },
  { code: 'alm1911', label: 'Almeida 1911' },
];

export function isPortugueseVersion(code: string): boolean {
  return PT_VERSIONS.some((v) => v.code === code);
}

/** Sigla em maiúsculas, ex.: `nvi` -> `NVI`. */
export function versionCode(code: string): string {
  return code.toUpperCase();
}

/** Nome amigável: `NVI · Nova Versão Internacional`; versões fora da lista aparecem só pela sigla. */
export function versionLabel(code: string): string {
  const known = PT_VERSIONS.find((v) => v.code === code);
  return known ? `${versionCode(code)} · ${known.label}` : versionCode(code);
}

export type VersionGroups = {
  portuguese: { code: string; label: string }[];
  others: { code: string; label: string }[];
};

/** Separa o que a API devolveu em português em destaque (na ordem do app) e demais idiomas (ordem alfabética). */
export function groupVersions(available: readonly BibleVersion[]): VersionGroups {
  const codes = new Set(available.map((v) => v.version));
  const portuguese = PT_VERSIONS.filter((v) => codes.has(v.code)).map((v) => ({
    code: v.code,
    label: versionLabel(v.code),
  }));
  const others = available
    .map((v) => v.version)
    .filter((code) => !isPortugueseVersion(code))
    .sort((a, b) => a.localeCompare(b))
    .map((code) => ({ code, label: versionLabel(code) }));
  return { portuguese, others };
}

/** Código guardado só vale se estiver na lista (ou se a lista ainda não carregou e for uma versão conhecida). */
export function sanitizeVersion(code: unknown, available?: readonly BibleVersion[]): string {
  if (typeof code !== 'string' || !code.trim()) return DEFAULT_VERSION;
  const normalized = code.trim().toLowerCase();
  if (available && available.length > 0) {
    return available.some((v) => v.version === normalized) ? normalized : DEFAULT_VERSION;
  }
  return /^[a-z0-9]{2,16}$/.test(normalized) ? normalized : DEFAULT_VERSION;
}
