import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PT_VERSIONS, groupVersions, versionCode, versionLabel } from '@/lib/versions';
import { Spacing } from '@/constants/theme';
import { useReaderSettings } from '@/contexts/reader-settings';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { bibleApi } from '@/services/bible-api';

import { Button } from './button';
import { ThemedText } from './themed-text';

/** Botão com a versão ativa; abre a lista completa de versões da API (português em destaque). */
export function VersionPicker({ compact = false }: { compact?: boolean }) {
  const { version, setVersion } = useReaderSettings();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const versions = useAsyncData('versions', () => bibleApi.getVersions());

  const groups =
    versions.status === 'success'
      ? groupVersions(versions.data)
      : {
          portuguese: PT_VERSIONS.map((v) => ({ code: v.code, label: versionLabel(v.code) })),
          others: [],
        };

  const choose = (code: string) => {
    setVersion(code);
    setOpen(false);
  };

  const renderOption = (code: string, label: string) => (
    <Pressable
      key={code}
      accessibilityRole="button"
      accessibilityState={{ selected: code === version }}
      onPress={() => choose(code)}
      style={[
        styles.option,
        { borderColor: theme.border, backgroundColor: code === version ? theme.backgroundSelected : theme.backgroundElement },
      ]}>
      <ThemedText type="small">{label}</ThemedText>
      {code === version && <ThemedText type="smallBold" themeColor="accent">✓</ThemedText>}
    </Pressable>
  );

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Versão da Bíblia: ${versionLabel(version)}. Toque para trocar.`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          pressed && styles.pressed,
        ]}>
        <ThemedText type="smallBold">{compact ? versionCode(version) : `Versão: ${versionCode(version)}`} ▾</ThemedText>
      </Pressable>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.background }]}>
            <ThemedText type="subtitle" style={styles.title}>
              Versão da Bíblia
            </ThemedText>
            <ScrollView contentContainerStyle={styles.list}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                Português
              </ThemedText>
              {groups.portuguese.map((v) => renderOption(v.code, v.label))}

              {versions.status === 'loading' && (
                <ThemedText type="small" themeColor="textSecondary">
                  Buscando outras versões…
                </ThemedText>
              )}
              {versions.status === 'error' && (
                <View style={styles.errorBox}>
                  <ThemedText type="small" themeColor="danger">
                    Não foi possível carregar as outras versões. {versions.error.message}
                  </ThemedText>
                  <Button label="Tentar novamente" variant="secondary" onPress={versions.retry} />
                </View>
              )}
              {groups.others.length > 0 && (
                <>
                  <ThemedText type="smallBold" themeColor="textSecondary" style={styles.groupTitle}>
                    Outros idiomas
                  </ThemedText>
                  {groups.others.map((v) => renderOption(v.code, v.label))}
                </>
              )}
            </ScrollView>
            <Button label="Fechar" variant="secondary" onPress={() => setOpen(false)} />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minHeight: 40,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  pressed: { opacity: 0.75 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    maxHeight: '85%',
    padding: Spacing.three,
    gap: Spacing.three,
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
  },
  title: { fontSize: 24, lineHeight: 32 },
  list: { gap: Spacing.two, paddingBottom: Spacing.three },
  groupTitle: { marginTop: Spacing.three },
  option: {
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.three,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  errorBox: { gap: Spacing.two },
});
