import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { Colors } from '@/constants/theme';
import { AuthProvider } from '@/contexts/auth';
import { ReaderSettingsProvider } from '@/contexts/reader-settings';
import { ReadingModesProvider } from '@/contexts/reading-modes';
import { ThemePreferenceProvider, useActiveScheme } from '@/contexts/theme-preference';
import type { ColorScheme } from '@/lib/palette';
import { statusBarStyle } from '@/lib/theme';

/** Tema de navegação (cabeçalho, fundo) com as cores da paleta do app. */
function navigationTheme(scheme: ColorScheme) {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const colors = Colors[scheme];
  return {
    ...base,
    dark: scheme === 'dark',
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.background,
      card: colors.backgroundElement,
      text: colors.text,
      border: colors.border,
      notification: colors.accent,
    },
  };
}

function ThemedStack() {
  const scheme = useActiveScheme();

  return (
    <ThemeProvider value={navigationTheme(scheme)}>
      <StatusBar style={statusBarStyle(scheme)} />
      <ReaderSettingsProvider>
        <ReadingModesProvider>
          <AuthProvider>
            <Stack>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              {/* Conta e login por cima da leitura: ao entrar, `router.back()` volta ao capítulo. */}
              <Stack.Screen name="login" options={{ title: 'Conta', headerBackTitle: 'Voltar' }} />
              <Stack.Screen name="livro/[abbrev]" options={{ title: 'Capítulos', headerBackTitle: 'Bíblia' }} />
              {/* Sem o gesto de voltar do iOS: arrastar na leitura troca de página; o botão Voltar do cabeçalho segue valendo. */}
              <Stack.Screen
                name="read/[abbrev]/[chapter]"
                options={{ title: 'Leitura', headerBackTitle: 'Voltar', gestureEnabled: false }}
              />
            </Stack>
          </AuthProvider>
        </ReadingModesProvider>
      </ReaderSettingsProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemePreferenceProvider>
      <ThemedStack />
    </ThemePreferenceProvider>
  );
}
