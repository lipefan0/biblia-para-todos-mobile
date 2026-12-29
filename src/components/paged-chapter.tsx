import { useEffect, useEffectEvent, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type TextLayoutEvent,
} from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { buildPagerItems, itemIndexForPage, itemIndexFromOffset, resolveSettle, stepTarget } from '@/lib/pager';
import {
  createEstimatedLineBreaker,
  currentVerseOfPage,
  pageIndexForVerse,
  pageProgressLabel,
  pageRangeLabel,
  paginateChapter,
  stripVersePrefix,
  type LineBreaker,
  type Page,
} from '@/lib/paginate-chapter';
import { keyToPageDelta, swipeDirection } from '@/lib/swipe';
import type { Chapter } from '@/types/bible';

import { Button } from './button';
import { ThemedText } from './themed-text';

const BASE_FONT_SIZE = 18;
const LINE_HEIGHT_FACTOR = 1.55;
const PAGE_PADDING_H = Spacing.three;
const PAGE_PADDING_V = Spacing.three;
const VERSE_GAP = Spacing.two;
/** Folga (px) para a medição nunca cortar a última linha. */
const HEIGHT_SAFETY = 4;
/** Se a medição real não terminar neste prazo, usa a estimativa. */
const MEASURE_TIMEOUT_MS = 1500;

type Area = { width: number; height: number };
type Anchor = { kind: 'first' } | { kind: 'last' } | { kind: 'verse'; verse: number };
type Measured = { signature: string; lines: Record<number, string[]> };

type Props = {
  chapter: Chapter;
  /** Quantos capítulos o livro tem (só para o rodapé "capítulo N de total"). */
  totalChapters: number;
  /** Existe capítulo antes/depois, na ordem do modo de leitura (inclui a virada de livro). */
  hasPrev: boolean;
  hasNext: boolean;
  /** Nome do destino, para o aviso de transição (ex.: "Lucas 1"). */
  prevLabel?: string;
  nextLabel?: string;
  /** Texto do aviso nas pontas (ex.: "início do roteiro"). */
  startNote: string;
  endNote: string;
  fontScale: number;
  /** Versículo a destacar (vindo da Busca ou do Versículo do Dia). */
  targetVerse?: number;
  /** Versículo em que abrir (por padrão, o destacado). */
  startVerse?: number;
  openAtLastPage?: boolean;
  onVerseChange?: (verse: number) => void;
  /** Toque num versículo: abre o assistente de estudo daquela passagem. */
  onStudyVerse?: (verse: number) => void;
  /** Elemento flutuante sobre a página (botão do assistente), no canto inferior direito da área de leitura. */
  overlay?: ReactNode;
  /** Espaço extra embaixo de cada página, para o `overlay` não cobrir texto. */
  bottomReserve?: number;
  /** Pedido de troca de capítulo; quem decide o destino é a tela (modo de leitura). */
  onNavigate: (direction: 'prev' | 'next') => void;
};

export function PagedChapter({
  chapter,
  totalChapters,
  hasPrev,
  hasNext,
  prevLabel,
  nextLabel,
  startNote,
  endNote,
  fontScale,
  targetVerse,
  startVerse,
  openAtLastPage = false,
  onVerseChange,
  onStudyVerse,
  overlay,
  bottomReserve = 0,
  onNavigate,
}: Props) {
  const theme = useTheme();
  const listRef = useRef<FlatList<PagerItemData>>(null);
  const areaRef = useRef<ComponentRef<typeof View>>(null);
  const navigating = useRef(false);
  // Na web, soltar o mouse depois de arrastar para virar a página não pode abrir o assistente.
  const justDragged = useRef(false);

  const [area, setArea] = useState<Area | null>(null);
  const [measured, setMeasured] = useState<Measured | null>(null);
  const [fallbackFor, setFallbackFor] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<Anchor>(() =>
    startVerse !== undefined ? { kind: 'verse', verse: startVerse } : openAtLastPage ? { kind: 'last' } : { kind: 'first' },
  );
  const [current, setCurrent] = useState<{ signature: string; page: number } | null>(null);

  const fontSize = BASE_FONT_SIZE * fontScale;
  const lineHeight = Math.round(fontSize * LINE_HEIGHT_FACTOR);
  const contentWidth = area ? Math.max(area.width - PAGE_PADDING_H * 2, 1) : 0;
  const contentHeight = area ? Math.max(area.height - PAGE_PADDING_V * 2 - bottomReserve - HEIGHT_SAFETY, lineHeight) : 0;
  const signature = area ? `${chapter.number}|${contentWidth}x${contentHeight}|${fontSize}` : '';

  const measuredNow = measured?.signature === signature ? measured : null;
  const useEstimate = fallbackFor === signature;

  // Reserva: se a medição real não responder (ex.: web), usa a estimativa depois de um prazo.
  useEffect(() => {
    if (!area || measuredNow) return;
    const timer = setTimeout(() => setFallbackFor(signature), MEASURE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [area, measuredNow, signature]);

  const pages: Page[] | null = useMemo(() => {
    if (!area) return null;
    let breakLines: LineBreaker | null = null;
    const estimate = createEstimatedLineBreaker({ width: contentWidth, fontSize });
    if (measuredNow) {
      const lines = measuredNow.lines;
      breakLines = (verse) => {
        const real = lines[verse.number];
        return real && real.length > 0 ? stripVersePrefix(verse.number, real) : estimate(verse);
      };
    } else if (useEstimate) {
      breakLines = estimate;
    }
    if (!breakLines) return null;
    return paginateChapter(chapter.verses, { height: contentHeight, lineHeight, verseGap: VERSE_GAP, breakLines });
  }, [area, measuredNow, useEstimate, chapter.verses, contentWidth, contentHeight, fontSize, lineHeight]);

  const items = useMemo(
    () => (pages ? buildPagerItems(pages.length, hasPrev, hasNext) : []),
    [pages, hasPrev, hasNext],
  );

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    const next = { width: Math.floor(width), height: Math.floor(height) };
    setArea((prev) => (prev && prev.width === next.width && prev.height === next.height ? prev : next));
  };

  const anchorPage = (all: Page[]) => {
    if (anchor.kind === 'last') return all.length - 1;
    if (anchor.kind === 'verse') return pageIndexForVerse(all, anchor.verse);
    return 0;
  };

  const pageIndex = pages ? (current?.signature === signature ? current.page : anchorPage(pages)) : 0;

  const settle = (itemIndex: number) => {
    if (!pages) return;
    const result = resolveSettle(items, itemIndex);
    if (!result) return;
    if (result.type === 'page') {
      setCurrent({ signature, page: result.pageIndex });
      const verse = currentVerseOfPage(pages, result.pageIndex);
      if (verse !== undefined) {
        setAnchor({ kind: 'verse', verse });
        onVerseChange?.(verse);
      }
      return;
    }
    if (navigating.current) return;
    navigating.current = true;
    onNavigate(result.type);
  };

  const step = (delta: number) => {
    const target = stepTarget(items.length, itemIndexForPage(pageIndex, hasPrev), delta);
    if (target === null) return;
    listRef.current?.scrollToIndex({ index: target, animated: true });
    settle(target);
  };

  // Web: setas do teclado e arrastar com o mouse também viram a página (no celular, o arraste é do próprio carrossel).
  const turnPage = useEffectEvent((delta: number) => step(delta));
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = areaRef.current as unknown as HTMLElement | null;
    let start: { x: number; y: number } | null = null;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const delta = keyToPageDelta(event.key);
      if (delta !== null) turnPage(delta);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button === 0) start = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!start) return;
      const direction = swipeDirection({ dx: event.clientX - start.x, dy: event.clientY - start.y });
      start = null;
      if (direction) {
        justDragged.current = true;
        setTimeout(() => {
          justDragged.current = false;
        }, 350);
        turnPage(direction === 'next' ? 1 : -1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    node?.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      node?.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const studyVerse = onStudyVerse
    ? (verse: number) => {
        if (!justDragged.current) onStudyVerse(verse);
      }
    : undefined;

  const textStyle = { fontSize, lineHeight, color: theme.text };
  const numberStyle = { color: theme.accent, fontSize: fontSize * 0.7, lineHeight, fontWeight: 700 as const };

  const body = (() => {
    if (!area) return null;
    if (!pages) {
      return (
        <>
          <PageMeasurer
            key={signature}
            signature={signature}
            chapter={chapter}
            width={contentWidth}
            textStyle={textStyle}
            numberStyle={numberStyle}
            onDone={(lines) => setMeasured({ signature, lines })}
          />
          <View style={styles.center} accessibilityLabel="Preparando as páginas">
            <ActivityIndicator color={theme.accent} />
            <ThemedText type="small" themeColor="textSecondary">
              Preparando as páginas…
            </ThemedText>
          </View>
        </>
      );
    }
    return (
      <FlatList
        key={signature}
        ref={listRef}
        data={items}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={itemIndexForPage(pageIndex, hasPrev)}
        getItemLayout={(_, index) => ({ length: area.width, offset: area.width * index, index })}
        keyExtractor={(item) => (item.kind === 'page' ? `p${item.pageIndex}` : item.kind)}
        windowSize={3}
        initialNumToRender={3}
        onMomentumScrollEnd={(e) => settle(itemIndexFromOffset(e.nativeEvent.contentOffset.x, area.width, items.length))}
        onScroll={
          Platform.OS === 'web'
            ? (e) => settle(itemIndexFromOffset(e.nativeEvent.contentOffset.x, area.width, items.length))
            : undefined
        }
        scrollEventThrottle={100}
        renderItem={({ item }) => {
          if (item.kind !== 'page') {
            return (
              <View style={[styles.sentinel, { width: area.width, height: area.height }]}>
                <ActivityIndicator color={theme.accent} />
                <ThemedText type="small" themeColor="textSecondary">
                  {item.kind === 'prev' ? `Abrindo ${prevLabel ?? 'o capítulo anterior'}…` : `Abrindo ${nextLabel ?? 'o próximo capítulo'}…`}
                </ThemedText>
              </View>
            );
          }
          const page = pages[item.pageIndex];
          return (
            <View style={[styles.page, { width: area.width, height: area.height, paddingBottom: PAGE_PADDING_V + bottomReserve }]}>
              {page.segments.map((segment) => (
                <VerseText
                  key={`${segment.verse}-${segment.startsVerse ? 's' : 'c'}`}
                  number={segment.verse}
                  text={segment.text}
                  showNumber={segment.startsVerse}
                  textStyle={textStyle}
                  numberStyle={numberStyle}
                  marked={segment.verse === targetVerse}
                  markColor={theme.highlight}
                  onPress={studyVerse ? () => studyVerse(segment.verse) : undefined}
                />
              ))}
            </View>
          );
        }}
      />
    );
  })();

  const page = pages?.[pageIndex];
  const atStart = !hasPrev && pageIndex === 0;
  const atEnd = !hasNext && pages !== null && pageIndex === pages.length - 1;

  return (
    <View style={styles.root}>
      <View ref={areaRef} style={styles.area} onLayout={onLayout}>
        {body}
        {overlay}
      </View>
      <View style={[styles.footer, { borderColor: theme.border }]}>
        <Button
          label="‹"
          variant="secondary"
          accessibilityLabel="Página anterior"
          disabled={!pages || atStart}
          onPress={() => step(-1)}
          style={styles.arrow}
        />
        <View style={styles.footerInfo}>
          <ThemedText type="small" style={styles.footerText}>
            {pages && page ? pageProgressLabel(pageIndex, pages.length) : 'Página …'}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.footerText}>
            {page ? `${pageRangeLabel(page)} · capítulo ${chapter.number} de ${totalChapters}${edgeNote(atStart, atEnd, startNote, endNote)}` : ' '}
          </ThemedText>
        </View>
        <Button
          label="›"
          variant="secondary"
          accessibilityLabel="Próxima página"
          disabled={!pages || atEnd}
          onPress={() => step(1)}
          style={styles.arrow}
        />
      </View>
    </View>
  );
}

/** Aviso nas pontas do livro, para o usuário saber que não há mais páginas. */
function edgeNote(atStart: boolean, atEnd: boolean, startNote: string, endNote: string): string {
  if (atEnd) return ` · ${endNote}`;
  if (atStart) return ` · ${startNote}`;
  return '';
}

type PagerItemData = ReturnType<typeof buildPagerItems>[number];

type TextStyleProps = {
  textStyle: { fontSize: number; lineHeight: number; color: string };
  numberStyle: { color: string; fontSize: number; lineHeight: number; fontWeight: 700 };
};

function VerseText({
  number,
  text,
  showNumber,
  textStyle,
  numberStyle,
  marked,
  markColor,
  onTextLayout,
  onPress,
}: TextStyleProps & {
  number: number;
  text: string;
  showNumber: boolean;
  marked?: boolean;
  markColor?: string;
  onTextLayout?: (event: TextLayoutEvent) => void;
  onPress?: () => void;
}) {
  return (
    <Text
      accessibilityLabel={showNumber ? `Versículo ${number}. ${text}` : text}
      onTextLayout={onTextLayout}
      onPress={onPress}
      accessibilityHint={onPress ? 'Toque para estudar este versículo com o assistente' : undefined}
      style={[textStyle, marked && markColor ? { backgroundColor: markColor } : null, styles.verse]}>
      {showNumber && <Text style={numberStyle}>{number} </Text>}
      {text.trim()}
    </Text>
  );
}

/**
 * Mede (fora da vista) quantas linhas cada versículo ocupa na largura real, com a mesma tipografia
 * da página. Chama `onDone` quando todos os versículos foram medidos.
 */
function PageMeasurer({
  chapter,
  width,
  textStyle,
  numberStyle,
  onDone,
}: TextStyleProps & {
  signature: string;
  chapter: Chapter;
  width: number;
  onDone: (lines: Record<number, string[]>) => void;
}) {
  const collected = useRef<Record<number, string[]>>({});
  const finished = useRef(false);

  const handle = (number: number, event: TextLayoutEvent) => {
    collected.current[number] = event.nativeEvent.lines.map((line) => line.text);
    if (!finished.current && Object.keys(collected.current).length === chapter.verses.length) {
      finished.current = true;
      onDone(collected.current);
    }
  };

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.measurer, { width }]}>
      {chapter.verses.map((verse) => (
        <VerseText
          key={verse.number}
          number={verse.number}
          text={verse.text}
          showNumber
          textStyle={textStyle}
          numberStyle={numberStyle}
          onTextLayout={(event) => handle(verse.number, event)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  area: { flex: 1, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  page: { paddingHorizontal: PAGE_PADDING_H, paddingVertical: PAGE_PADDING_V, gap: VERSE_GAP, overflow: 'hidden' },
  verse: { fontWeight: 400 },
  sentinel: { alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  measurer: { position: 'absolute', top: 0, left: PAGE_PADDING_H, opacity: 0, gap: VERSE_GAP },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerInfo: { flex: 1, alignItems: 'center' },
  footerText: { textAlign: 'center' },
  arrow: { minWidth: 52, minHeight: 44, paddingHorizontal: Spacing.three },
});
