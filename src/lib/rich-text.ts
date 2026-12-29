/**
 * Lê o texto simples (com **negrito** e listas) que a IA devolve e o separa em blocos para a tela,
 * sem precisar de uma biblioteca de Markdown. Só entende o básico: parágrafos, "- item" / "1. item",
 * títulos "#" (viram parágrafo em negrito) e **negrito**.
 */
export type Span = { text: string; bold: boolean };
export type Block =
  | { kind: 'paragraph'; spans: Span[] }
  | { kind: 'bullet'; marker: string; spans: Span[] };

/** Quebra uma linha em pedaços normais e em negrito. */
export function parseSpans(line: string): Span[] {
  const spans: Span[] = [];
  const pattern = /\*\*([^*]+)\*\*/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(line)) !== null) {
    if (match.index > last) spans.push({ text: line.slice(last, match.index), bold: false });
    spans.push({ text: match[1], bold: true });
    last = match.index + match[0].length;
  }
  if (last < line.length) spans.push({ text: line.slice(last), bold: false });
  // Sobrou "**" solto (negrito sem fechar): some com os asteriscos.
  return spans.map((s) => (s.bold ? s : { ...s, text: s.text.replace(/\*\*/g, '') })).filter((s) => s.text !== '');
}

export function parseRichText(input: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];

  const flush = () => {
    if (paragraph.length === 0) return;
    blocks.push({ kind: 'paragraph', spans: parseSpans(paragraph.join(' ')) });
    paragraph = [];
  };

  for (const raw of input.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (line === '') {
      flush();
      continue;
    }
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: 'paragraph', spans: [{ text: heading[1].replace(/\*\*/g, ''), bold: true }] });
      continue;
    }
    const bullet = /^([-*•])\s+(.*)$/.exec(line);
    if (bullet) {
      flush();
      blocks.push({ kind: 'bullet', marker: '•', spans: parseSpans(bullet[2]) });
      continue;
    }
    const numbered = /^(\d{1,2})[.)]\s+(.*)$/.exec(line);
    if (numbered) {
      flush();
      blocks.push({ kind: 'bullet', marker: `${numbered[1]}.`, spans: parseSpans(numbered[2]) });
      continue;
    }
    paragraph.push(line);
  }
  flush();
  return blocks.filter((b) => b.spans.length > 0);
}
