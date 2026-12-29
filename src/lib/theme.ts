import type { ColorScheme } from './palette';

export const THEME_STORAGE_KEY = 'biblia-para-todos:theme:v1';

/** Escolha do usuário. `null` = seguir o tema do aparelho. */
export type ThemePreference = ColorScheme | null;

/** Tema do aparelho pode vir vazio (`null`/`undefined`); nesse caso usamos o claro. */
export function systemScheme(system: string | null | undefined): ColorScheme {
  return system === 'dark' ? 'dark' : 'light';
}

/** Tema que vale agora: a escolha do usuário, ou o do aparelho quando não há escolha. */
export function resolveScheme(preference: ThemePreference, system: string | null | undefined): ColorScheme {
  return preference ?? systemScheme(system);
}

/** Lê o que foi guardado; qualquer coisa fora de `light`/`dark` vira "sem escolha". */
export function parseStoredTheme(raw: string | null | undefined): ThemePreference {
  return raw === 'light' || raw === 'dark' ? raw : null;
}

/** Texto a guardar; `null` significa apagar a chave (voltar a seguir o aparelho). */
export function serializeTheme(preference: ThemePreference): string | null {
  return preference;
}

/** Troca de claro para escuro e vice-versa. */
export function toggleScheme(current: ColorScheme): ColorScheme {
  return current === 'dark' ? 'light' : 'dark';
}

/** Barra de status: ícones escuros no tema claro e claros no escuro. */
export function statusBarStyle(scheme: ColorScheme): 'dark' | 'light' {
  return scheme === 'dark' ? 'light' : 'dark';
}

export const THEME_OPTIONS: readonly { value: ThemePreference; label: string }[] = [
  { value: null, label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
];

/** O pedaço do AsyncStorage que usamos (permite testar com um armazenamento de mentira). */
export type ThemeStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

/** Lê a escolha guardada; se o armazenamento falhar, segue o aparelho. */
export async function loadThemePreference(storage: ThemeStorage): Promise<ThemePreference> {
  try {
    return parseStoredTheme(await storage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null;
  }
}

/** Guarda a escolha (ou apaga, se for "seguir o aparelho"). Falha em silêncio: vale só nesta sessão. */
export async function saveThemePreference(storage: ThemeStorage, preference: ThemePreference): Promise<void> {
  try {
    const stored = serializeTheme(preference);
    if (stored === null) await storage.removeItem(THEME_STORAGE_KEY);
    else await storage.setItem(THEME_STORAGE_KEY, stored);
  } catch {
    // sem armazenamento disponível
  }
}
