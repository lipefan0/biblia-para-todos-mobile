import { describe, expect, it } from 'vitest';

import { Colors, contrastRatio } from './palette';
import {
  THEME_OPTIONS,
  THEME_STORAGE_KEY,
  loadThemePreference,
  parseStoredTheme,
  resolveScheme,
  saveThemePreference,
  serializeTheme,
  statusBarStyle,
  systemScheme,
  toggleScheme,
  type ThemeStorage,
} from './theme';

function memoryStorage(initial: Record<string, string> = {}): ThemeStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: async (key) => data[key] ?? null,
    setItem: async (key, value) => {
      data[key] = value;
    },
    removeItem: async (key) => {
      delete data[key];
    },
  };
}

describe('paleta', () => {
  it('usa exatamente as cores combinadas', () => {
    expect(Colors.light).toMatchObject({
      background: '#F4F1EA',
      backgroundElement: '#FAF8F3',
      border: '#E5DFD3',
      text: '#222222',
      textSecondary: '#6B655B',
      accent: '#8B5E34',
      highlight: '#EFE6D5',
    });
    expect(Colors.dark).toMatchObject({
      background: '#121417',
      backgroundElement: '#1C1F24',
      border: '#2B3038',
      text: '#E1E4ED',
      textSecondary: '#99A1AF',
      accent: '#D4A359',
      highlight: '#2A251B',
    });
  });

  it('claro e escuro têm as mesmas chaves, todas em #RRGGBB', () => {
    expect(Object.keys(Colors.dark).sort()).toEqual(Object.keys(Colors.light).sort());
    for (const scheme of [Colors.light, Colors.dark]) {
      for (const value of Object.values(scheme)) expect(value).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it('nunca usa branco puro nem preto puro', () => {
    for (const scheme of [Colors.light, Colors.dark]) {
      for (const value of Object.values(scheme)) {
        expect(value.toUpperCase()).not.toBe('#FFFFFF');
        expect(value.toUpperCase()).not.toBe('#000000');
      }
    }
  });

  it.each(['light', 'dark'] as const)('tem contraste de leitura (WCAG AA, 4.5) no tema %s', (name) => {
    const c = Colors[name];
    for (const surface of [c.background, c.backgroundElement]) {
      expect(contrastRatio(c.text, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.textSecondary, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.accent, surface)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.text, c.highlight)).toBeGreaterThanOrEqual(4.5);
  });

  it('contrastRatio dá 21 entre preto e branco e 1 entre cores iguais', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#8B5E34', '#8B5E34')).toBeCloseTo(1, 5);
  });
});

describe('resolução do tema', () => {
  it('sem escolha, segue o aparelho', () => {
    expect(resolveScheme(null, 'dark')).toBe('dark');
    expect(resolveScheme(null, 'light')).toBe('light');
  });

  it('sem escolha e sem tema do aparelho, usa o claro', () => {
    expect(resolveScheme(null, null)).toBe('light');
    expect(resolveScheme(null, undefined)).toBe('light');
    expect(systemScheme('qualquer-coisa')).toBe('light');
  });

  it('a escolha do usuário vence o aparelho', () => {
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
    expect(resolveScheme('dark', null)).toBe('dark');
  });

  it('barra de status: ícones escuros no claro e claros no escuro', () => {
    expect(statusBarStyle('light')).toBe('dark');
    expect(statusBarStyle('dark')).toBe('light');
  });

  it('oferece Automático, Claro e Escuro', () => {
    expect(THEME_OPTIONS.map((o) => o.value)).toEqual([null, 'light', 'dark']);
    expect(THEME_OPTIONS.map((o) => o.label)).toEqual(['Automático', 'Claro', 'Escuro']);
  });
});

describe('alternar claro/escuro', () => {
  it('um toque troca de tema, dois voltam', () => {
    expect(toggleScheme('light')).toBe('dark');
    expect(toggleScheme('dark')).toBe('light');
    expect(toggleScheme(toggleScheme('light'))).toBe('light');
  });

  it('com o aparelho escuro e sem escolha, o toque leva ao claro', () => {
    expect(toggleScheme(resolveScheme(null, 'dark'))).toBe('light');
  });
});

describe('persistência', () => {
  it('lê só light/dark; o resto vira "sem escolha"', () => {
    expect(parseStoredTheme('light')).toBe('light');
    expect(parseStoredTheme('dark')).toBe('dark');
    expect(parseStoredTheme(null)).toBeNull();
    expect(parseStoredTheme(undefined)).toBeNull();
    expect(parseStoredTheme('')).toBeNull();
    expect(parseStoredTheme('azul')).toBeNull();
    expect(parseStoredTheme('{"theme":"dark"}')).toBeNull();
  });

  it('serializa a escolha e usa null para "sem escolha"', () => {
    expect(serializeTheme('dark')).toBe('dark');
    expect(serializeTheme('light')).toBe('light');
    expect(serializeTheme(null)).toBeNull();
  });

  it('guarda e recupera a escolha entre sessões', async () => {
    const storage = memoryStorage();
    await saveThemePreference(storage, 'dark');
    expect(storage.data[THEME_STORAGE_KEY]).toBe('dark');
    expect(await loadThemePreference(storage)).toBe('dark');

    await saveThemePreference(storage, toggleScheme('dark'));
    expect(await loadThemePreference(storage)).toBe('light');
  });

  it('"Automático" apaga a escolha guardada', async () => {
    const storage = memoryStorage({ [THEME_STORAGE_KEY]: 'dark' });
    await saveThemePreference(storage, null);
    expect(THEME_STORAGE_KEY in storage.data).toBe(false);
    expect(await loadThemePreference(storage)).toBeNull();
  });

  it('valor estranho guardado não quebra: segue o aparelho', async () => {
    const storage = memoryStorage({ [THEME_STORAGE_KEY]: 'roxo' });
    expect(await loadThemePreference(storage)).toBeNull();
  });

  it('falha do armazenamento não quebra nem lança erro', async () => {
    const broken: ThemeStorage = {
      getItem: async () => {
        throw new Error('sem disco');
      },
      setItem: async () => {
        throw new Error('sem disco');
      },
      removeItem: async () => {
        throw new Error('sem disco');
      },
    };
    expect(await loadThemePreference(broken)).toBeNull();
    await expect(saveThemePreference(broken, 'dark')).resolves.toBeUndefined();
    await expect(saveThemePreference(broken, null)).resolves.toBeUndefined();
  });
});
