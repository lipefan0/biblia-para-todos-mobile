import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { ReaderSettingsProvider } from '@/contexts/reader-settings';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <ReaderSettingsProvider>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="livro/[abbrev]" options={{ title: 'Capítulos', headerBackTitle: 'Bíblia' }} />
          <Stack.Screen name="read/[abbrev]/[chapter]" options={{ title: 'Leitura', headerBackTitle: 'Voltar' }} />
        </Stack>
      </ReaderSettingsProvider>
    </ThemeProvider>
  );
}
